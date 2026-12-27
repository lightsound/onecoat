package main

import (
	"context"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"net/http"
	"runtime"
	"slices"
	"sync"
	"sync/atomic"
	"time"

	"github.com/egoist/mygo"
)

// 撮影所。見えない窓（撮影係）が本物の画面を描き、アプリがそれを撮り、画像工場が縮小と圧縮をする。

const pages, scenes, seeds = 12, 5, 5 // 12種類の画面 × 5つの状態 × 5通りのデータ = 300枚
const crewMax = 6

var screenNames = [pages]string{"Signal", "Orders", "Library", "Album", "Search", "Settings", "Profile", "Stats", "Login", "Cart", "Inbox", "Radio"}

type pic struct {
	V     string `json:"v"` // 画像の版。撮り直すと変わる
	E     string `json:"e"` // 画面の入口のアドレス。部品を直すと変わる
	Scene int    `json:"c"`
	Seed  int    `json:"s"`
	Spoil string `json:"f,omitempty"` // わざと入れる崩れ
	Yen   string `json:"y,omitempty"` // 実行時の設定（つながりに出ないもの）
	name  string
	data  []byte
}
type job struct {
	I     int    `json:"i"`
	Quit  bool   `json:"quit"` // 作り直す前の古い窓に、仕事をやめさせる
	Entry string `json:"entry"`
	Scene int    `json:"scene"`
	Seed  int    `json:"seed"`
	Spoil string `json:"spoil,omitempty"`
	Yen   string `json:"yen,omitempty"`
}
type rendered struct {
	F     *facts  `json:"f"`
	K     int     `json:"k"`
	G     int     `json:"g"`
	I     int     `json:"i"`
	MS    float64 `json:"ms"`
	DPR   float64 `json:"dpr"`
	Error string  `json:"error"`
}

type studio struct {
	homes [crewMax]string // 撮影係ごとのアドレス
	graph *graph
	front func()
	done  [crewMax]chan rendered
	born  time.Time

	mu      sync.Mutex
	pics    []pic
	seq     int
	bell    chan struct{} // 変わるたびに閉じて作り直す
	shown   bool          // 撮影係の窓を表示した形で開くか
	move    bool          // 動くものを止めずに撮る（くらべるため）
	found   any           // 見つけた変化の一覧（judge.go）
	viewing any           // いま見くらべている画面
	crew    [crewMax]crewman
	notes   []*trouble
	wait    atomic.Int32 // 遅れて来る答えや、macOSの記録を待っている数
	works   atomic.Int32 // いま撮影の答えを待っている数
	waits   []float64    // うまくいった撮影の待ち時間
	log     []string     // 最初に止まったときの、WebKitの記録
}

// crewman は、撮影係の窓1つ。
type crewman struct {
	win      *mygo.Window
	gen      int      // 作り直すたびに増える
	turn     chan job // 窓ごとに別。前の窓の待ち受けが、新しい窓の仕事を取らないように
	pid, gpu int      // 画面のプロセスと、WebKitの描画係（GPUプロセス）
	made     time.Time
	beat     beat
	beatAt   time.Time
	shots    int
}

// beat は、窓の中から0.5秒ごとに届く知らせ。
type beat struct {
	K    int    `json:"k"`
	G    int    `json:"g"`
	See  string `json:"see"`  // visible / hidden
	Main int    `json:"main"` // 画面側の処理が一番長く止まっていた時間（ms）
	Side int    `json:"side"` // 裏の担当（worker）が一番長く止まっていた時間（ms）
}

func newStudio(g *graph) *studio {
	st := &studio{graph: g, bell: make(chan struct{}), born: time.Now()}
	for k := range crewMax {
		st.done[k] = make(chan rendered, 4)
	}
	for i := range pages * scenes * seeds {
		n := screenNames[i%pages]
		st.pics = append(st.pics, pic{E: g.entry[n], Scene: i / pages % scenes, Seed: i / (pages * scenes), name: n})
	}
	return st
}

func (st *studio) ring() { // muを持って呼ぶ
	st.seq++
	close(st.bell)
	st.bell = make(chan struct{})
}

func (st *studio) list(ctx context.Context, since int) any {
	st.mu.Lock()
	if st.seq == since {
		b := st.bell
		st.mu.Unlock()
		select {
		case <-b:
			time.Sleep(20 * time.Millisecond) // 続けて届く分をまとめる
		case <-ctx.Done():
		case <-time.After(20 * time.Second):
		}
		st.mu.Lock()
	}
	defer st.mu.Unlock()
	return map[string]any{"seq": st.seq, "pics": slices.Clone(st.pics), "found": st.found, "look": st.viewing}
}

func (st *studio) data(i int) []byte {
	st.mu.Lock()
	defer st.mu.Unlock()
	if i < 0 || i >= len(st.pics) {
		return nil
	}
	return st.pics[i].data
}

// turnOf は、撮影係に次の画面を渡す。
func (st *studio) turnOf(w http.ResponseWriter, r *http.Request) {
	var q struct{ K, G int }
	_ = json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<10)).Decode(&q)
	j := job{I: -1}
	if q.K >= 0 && q.K < crewMax {
		st.mu.Lock()
		c := st.crew[q.K]
		st.mu.Unlock()
		if c.gen != q.G {
			j.Quit = true
		} else {
			select {
			case j = <-c.turn:
			case <-r.Context().Done():
			case <-time.After(5 * time.Second):
			}
		}
	}
	_ = json.NewEncoder(w).Encode(j)
}

func (st *studio) current(k, g int) bool {
	st.mu.Lock()
	defer st.mu.Unlock()
	return k >= 0 && k < crewMax && st.crew[k].gen == g
}

func (st *studio) gotRendered(m rendered) {
	if st.current(m.K, m.G) {
		push(st.done[m.K], m)
	}
}

func (st *studio) gotBeat(b beat) {
	st.mu.Lock()
	defer st.mu.Unlock()
	if b.K >= 0 && b.K < crewMax && st.crew[b.K].gen == b.G {
		b.Main, b.Side = max(b.Main, st.crew[b.K].beat.Main), max(b.Side, st.crew[b.K].beat.Side)
		st.crew[b.K].beat, st.crew[b.K].beatAt = b, time.Now()
	}
}

// open は、撮影係kの窓を新しく作る。前の窓は返すだけで、捨てるのは呼んだ側。
func (st *studio) open(k int, show bool) (old *mygo.Window) {
	st.mu.Lock()
	c := &st.crew[k]
	old = c.win
	*c = crewman{gen: c.gen + 1, turn: make(chan job), made: time.Now()}
	gen := c.gen
	st.mu.Unlock()
	more := ""
	if st.move {
		more = "&move=1"
	}
	w := mygo.NewWindow(mygo.WindowOptions{URL: fmt.Sprintf("%s/crew.html?k=%d&g=%d%s", st.homes[k], k, gen, more), Title: "撮影係", Width: 1200, Height: 800, Hidden: true, Frameless: true, SkipTaskbar: true,
		Page: mygo.PageOptions{BackgroundThrottling: mygo.ThrottlingOff}})
	if show {
		w.ShowInactive()
		if st.front != nil {
			st.front() // キャンバスの窓を手前に戻す
		}
	}
	st.mu.Lock()
	c.win = w
	st.mu.Unlock()
	return old
}

// remake は、撮影係kの窓を作り直す。窓を作る命令ごと返ってこないときは、あきらめて false を返す。
func (st *studio) remake(k int, old func(*mygo.Window)) bool {
	return within(10*time.Second, func() {
		if w := st.open(k, st.shown); w != nil {
			go old(w)
		}
	})
}

// within は、f が d のあいだに終わったかを返す。終わらなければ置いていく。
func within(d time.Duration, f func()) bool {
	ok := make(chan struct{})
	go func() { f(); close(ok) }()
	select {
	case <-ok:
		return true
	case <-time.After(d):
		return false
	}
}

func (st *studio) genOf(k int) int { st.mu.Lock(); defer st.mu.Unlock(); return st.crew[k].gen }

func destroy(w *mygo.Window) { w.Destroy() }

// hire は、撮影係の窓を n 人分、新しくそろえ、1枚ずつ試し撮りをする。撮れた人数を返す。
func (st *studio) hire(n int, show bool) (int, string) {
	st.shown = show
	why := ""
	good := 0
	for k := range crewMax {
		st.mu.Lock()
		w := st.crew[k].win
		st.crew[k].win = nil
		st.crew[k].gen++
		st.mu.Unlock()
		if w != nil {
			go w.Destroy()
		}
	}
	var wg sync.WaitGroup
	var mu sync.Mutex
	for k := range n {
		wg.Go(func() {
			for try := range 2 {
				if !st.remake(k, destroy) {
					mu.Lock()
					why = "窓を作る命令が返ってこない"
					mu.Unlock()
					return
				}
				r, _, bad := st.shoot(k, 0, try)
				if bad == nil && !r.alive() {
					bad = &trouble{stage: "試し撮り", what: "真っ白な画像になった", k: k, gen: st.genOf(k), name: st.pics[0].name, try: try, shown: show, from: time.Now()}
					st.note(bad)
				}
				mu.Lock()
				if bad == nil {
					good++
					mu.Unlock()
					return
				}
				why = bad.what
				mu.Unlock()
			}
		})
	}
	wg.Wait()
	return good, why
}

type shot struct {
	px                 []byte
	f                  *facts // 部品の場所など
	w, h               int
	render, snap, copy float64 // ミリ秒
}

// alive は、何かが描かれているか（1色だけではないか）。
func (r shot) alive() bool {
	for i := 0; i < len(r.px); i += 4004 &^ 3 {
		if r.px[i] != r.px[0] || r.px[i+1] != r.px[1] || r.px[i+2] != r.px[2] {
			return true
		}
	}
	return false
}

// 段階ごとに待つ時間。WebKitの中には描画係の返事を15秒まで待つ所があるので、撮影だけはそれより長く待つ。
var turnLimit, renderLimit, snapLimit, lateLimit = 8 * time.Second, 10 * time.Second, 20 * time.Second, 40 * time.Second

// shoot は1枚を描かせて撮る。撮影係kは同時に1つの仕事しかしない。だめだったら、何が起きていたかを記録して返す。
func (st *studio) shoot(k, i, try int) (shot, string, *trouble) {
	st.mu.Lock()
	p, man := st.pics[i], st.crew[k]
	st.mu.Unlock()
	t := &trouble{k: k, i: i, name: p.name, try: try, gen: man.gen, shown: st.shown, shots: man.shots, pid: man.pid, gpu: man.gpu, from: time.Now(), age: time.Since(man.made)}
	fail := func(stage, what string) (shot, string, *trouble) {
		t.stage, t.what, t.waited = stage, what, time.Since(t.from)
		st.look(t)
		st.note(t)
		return shot{}, "", t
	}
	if man.win == nil {
		return fail("準備", "窓がない")
	}
	drain(st.done[k])
	select {
	case man.turn <- job{I: i, Entry: st.homes[k] + "/" + p.E, Scene: p.Scene, Seed: p.Seed, Spoil: p.Spoil, Yen: p.Yen}:
	case <-time.After(turnLimit):
		return fail("受け取り", "撮影係の返事がない")
	}
	t.from = time.Now()
	limit := time.After(renderLimit)
	var m rendered
	for m.I = -1; m.I != i; {
		select {
		case m = <-st.done[k]:
			if hang("render", i) {
				m.I = -1
			}
		case <-limit:
			return fail("描画", "画面を描き終わらない")
		}
	}
	if m.Error != "" {
		return fail("描画", m.Error)
	}
	type answer struct {
		b   []byte
		err error
		at  time.Time
	}
	t.from, t.with = time.Now(), int(st.works.Add(1))
	ch := make(chan answer, 1)
	go func() {
		b, err := man.win.CapturePage()
		if hang("snap", i) {
			time.Sleep(snapLimit + 2*time.Second)
		}
		st.works.Add(-1)
		ch <- answer{b, err, time.Now()}
	}()
	early := time.After(snapLimit / 6)
	late := time.After(snapLimit)
	slow := false
	for {
		select {
		case a := <-ch:
			if a.err != nil {
				return fail("撮影", a.err.Error())
			}
			ms := float64(a.at.Sub(t.from).Microseconds()) / 1000
			if slow { // 長くかかったが、答えは来た
				t.stage, t.what, t.waited, t.fine = "撮影", "遅かったが撮れた", a.at.Sub(t.from), true
				st.note(t)
			}
			st.mu.Lock()
			st.waits = append(st.waits, ms)
			c := &st.crew[k]
			c.shots++
			ask := c.pid == 0 && c.gen == man.gen
			st.mu.Unlock()
			if ask { // 番号は、元気なうちに聞いておく
				within(2*time.Second, func() {
					pid, gpu := man.win.Page().ProcessID(), man.win.Page().GPUProcessID()
					st.mu.Lock()
					if c.gen == man.gen {
						c.pid, c.gpu = pid, gpu
					}
					st.mu.Unlock()
				})
			}
			u := func(at int) uint32 { return binary.LittleEndian.Uint32(a.b[at:]) }
			r := shot{f: m.F, px: a.b[16:], w: int(u(0)), h: int(u(4)), render: m.MS, snap: float64(u(8)) / 1000, copy: float64(u(12)) / 1000}
			// 窓の大きさが違ったら、左上の1200×800の分だけを使う
			if want := r.w * 2 / 3; r.h > want && runtime.GOOS == "darwin" {
				r.px, r.h = r.px[:r.w*want*4], want
			}
			return r, p.E, nil
		case <-early: // もう遅い。待ちながら、どこが止まっているかを調べる
			slow = true
			go st.probe(t)
		case <-late:
			st.wait.Add(1)
			go func() { // あとから答えが来るかも見ておく
				defer st.wait.Add(-1)
				select {
				case a := <-ch:
					st.mu.Lock()
					t.late, t.lateErr = a.at.Sub(t.from), a.err
					st.mu.Unlock()
				case <-time.After(lateLimit):
				}
			}()
			return fail("撮影", "撮影の答えが来ない")
		}
	}
}

type factory struct {
	name    string
	make    func(src []byte, w, h int, out []byte) int
	compare func(a, b []byte, w, h int, ask []int32, out []byte, stats []uint32) int
	in      func() // その担当（スレッド）で最初に呼ぶ
	out     func()
}

func nothing() {}

var goFactory = factory{"Go", makeGo, compareGo, nothing, nothing}

func bloodFactory() factory {
	return factory{"Blood", makeBlood, compareBlood, func() { bloodEnter() }, func() { bloodLeave() }}
}

type shootStats struct {
	n                              int
	total                          time.Duration
	render, snap, copy, make, comp []float64
	w, h                           int
	redo                           int    // やり直した回数
	odd                            []int  // 撮れたが、くらべられなかった画面
	skip                           []int  // 撮れずに飛ばした画面
	why                            string // 飛ばしたときの、最後の理由
}

func (s shootStats) good() int { return s.n - len(s.skip) }

// plan は、撮り直しの頼み方。
type plan struct {
	hidden bool // 隠した窓で撮る（撮り方くらべ用）
	hire   int  // 用意する窓の数。crewより多いときだけ使う
	crew   int
	f      factory
	tries  int           // 1枚につき何回まで試すか
	limit  time.Duration // 全体で使ってよい時間。過ぎたら残りは飛ばす
	stop   int           // これだけ失敗したら残りは飛ばす。0なら気にしない
	// 撮れた1枚を受け取る。画像にし直す必要がないとき（前と同じとき）は false を返す。くらべるのにかかった時間も返す
	keep func(i int, r shot) (bool, time.Duration, error)
}

// retake は、ids の画面を撮り直して画像にする。撮影係は crew 人、画像工場は全部のCPUを使う。
// 1枚が終わらなくても、その窓を作り直してやり直し、だめなら飛ばして、ほかは最後まで撮る。
func (st *studio) retake(ids []int, o plan) shootStats {
	s := shootStats{n: len(ids)}
	var mu sync.Mutex
	t0 := time.Now()
	type ask struct{ i, try int }
	var todo []ask
	for _, i := range ids {
		todo = append(todo, ask{i, 0})
	}
	bad := 0
	next := func() (ask, bool) {
		mu.Lock()
		defer mu.Unlock()
		if len(todo) == 0 || time.Since(t0) > o.limit || o.stop > 0 && bad >= o.stop {
			return ask{}, false
		}
		a := todo[0]
		todo = todo[1:]
		return a, true
	}
	type film struct {
		i int
		r shot
	}
	films := make(chan film, 2)
	var shooters, makers sync.WaitGroup
	for k := range o.crew {
		shooters.Go(func() {
			row := 0 // 続けて失敗した数
			for {
				a, ok := next()
				if !ok {
					return
				}
				r, _, t := st.shoot(k, a.i, a.try)
				if t == nil {
					row = 0
					mu.Lock()
					s.render, s.snap, s.copy = append(s.render, r.render), append(s.snap, r.snap), append(s.copy, r.copy)
					s.w, s.h = r.w, r.h
					mu.Unlock()
					films <- film{a.i, r}
					continue
				}
				row++
				mu.Lock()
				bad++
				s.why = t.what
				if a.try+1 < o.tries {
					s.redo++
					todo = append([]ask{{a.i, a.try + 1}}, todo...)
				} else {
					s.skip = append(s.skip, a.i)
				}
				mu.Unlock()
				// 止まった窓は、遅れて答えが来るかを見てから捨てる
				if !st.remake(k, func(w *mygo.Window) { time.Sleep(lateLimit); w.Destroy() }) || row >= 3 {
					return
				}
			}
		})
	}
	for range runtime.NumCPU() {
		makers.Go(func() {
			runtime.LockOSThread()
			defer runtime.UnlockOSThread()
			o.f.in()
			defer o.f.out()
			for m := range films {
				if err := trim(&m.r); err != nil {
					mu.Lock()
					s.skip, s.why = append(s.skip, m.i), err.Error()
					mu.Unlock()
					continue
				}
				changed := true
				if o.keep != nil {
					ok, d, err := o.keep(m.i, m.r)
					mu.Lock()
					s.comp = append(s.comp, float64(d.Microseconds())/1000)
					if err != nil {
						s.odd, s.why = append(s.odd, m.i), err.Error()
					}
					mu.Unlock()
					changed = ok
				}
				if !changed {
					continue
				}
				out := make([]byte, madeLen)
				t := time.Now()
				n := o.f.make(m.r.px, m.r.w, m.r.h, out)
				d := time.Since(t)
				mu.Lock()
				s.make = append(s.make, float64(d.Microseconds())/1000)
				if n != madeLen {
					s.skip, s.why = append(s.skip, m.i), "画像工場が途中で止まった"
				}
				mu.Unlock()
				if n == madeLen {
					st.put(m.i, out)
				}
			}
		})
	}
	shooters.Wait()
	close(films)
	makers.Wait()
	for _, a := range todo { // 時間切れなどで手を付けなかった分
		s.skip = append(s.skip, a.i)
	}
	if len(todo) > 0 && s.why == "" {
		s.why = "時間切れ"
	}
	s.total = time.Since(t0)
	return s
}

func (st *studio) put(i int, data []byte) {
	st.mu.Lock()
	defer st.mu.Unlock()
	p := &st.pics[i]
	p.data, p.V = data, fmt.Sprintf("%d", st.seq+1)
	st.ring()
}

// trim は、撮った画像を、くらべる大きさ（720×480）にそろえる。Macでは、はじめからこの大きさで撮るので何もしない。
func trim(r *shot) error {
	if r.w == shotW && r.h >= shotH {
		r.px, r.h = r.px[:shotW*shotH*4], shotH
		return nil
	}
	if r.w == shotW && r.h > shotH-8 { // 端数で少し足りないときは、最後の行をくり返す
		for r.h < shotH {
			r.px = append(r.px[:r.h*shotW*4:r.h*shotW*4], r.px[(r.h-1)*shotW*4:r.h*shotW*4]...)
			r.h++
		}
		return nil
	}
	if r.w < shotW || r.h < shotH {
		return fmt.Errorf("撮れた画像が小さすぎる（%d×%d）", r.w, r.h)
	}
	out := make([]byte, shotW*shotH*4)
	shrink(r.px, r.w, min(r.h, r.w*2/3), out, shotW, shotH)
	r.px, r.w, r.h = out, shotW, shotH
	return nil
}

// point は、部品を直したあとに、どの画面を撮り直すかを決める。
func (st *studio) point() (ids []int, seq int) {
	st.mu.Lock()
	defer st.mu.Unlock()
	for i := range st.pics {
		if e := st.graph.entry[st.pics[i].name]; e != st.pics[i].E {
			st.pics[i].E = e
			ids = append(ids, i)
		}
	}
	st.ring()
	return ids, st.seq
}
