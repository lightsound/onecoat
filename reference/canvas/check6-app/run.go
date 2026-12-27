package main

import (
	"fmt"
	"os"
	"runtime"
	"slices"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/egoist/mygo"
)

// work は、速さをくらべるための1組。
type work struct {
	a, b []byte
	ask  []int32
}

// race は、同じ組を threads 本の担当でくらべ続け、1秒あたり何枚できるかを返す。
func race(f factory, list []work, threads int, d time.Duration) float64 {
	var n atomic.Int64
	var wg, up sync.WaitGroup
	up.Add(threads)
	ready := make(chan struct{})
	var to time.Time
	for t := range threads {
		wg.Go(func() {
			runtime.LockOSThread()
			defer runtime.UnlockOSThread()
			f.in()
			defer f.out()
			s := newSheet(maxParts)
			one := func(i int) {
				w := list[i%len(list)]
				f.compare(w.a, w.b, shotW, shotH, w.ask, s.out, s.stats[:statHead+len(w.ask)/8*statRect])
			}
			one(t) // 1回目は数えない
			up.Done()
			<-ready
			for i := t * len(list) / threads; ; i++ {
				one(i)
				if !time.Now().Before(to) {
					return
				}
				n.Add(1)
			}
		})
	}
	up.Wait()
	to = time.Now().Add(d)
	close(ready)
	wg.Wait()
	return float64(n.Load()) / d.Seconds()
}

// sweep は、全部の組を1回ずつくらべ終わるまでの時間。
func sweep(f factory, list []work, threads int) time.Duration {
	best := time.Hour
	for range 5 {
		var at atomic.Int64
		var wg sync.WaitGroup
		t0 := time.Now()
		for range threads {
			wg.Go(func() {
				runtime.LockOSThread()
				defer runtime.UnlockOSThread()
				f.in()
				defer f.out()
				s := newSheet(maxParts)
				for i := int(at.Add(1)) - 1; i < len(list); i = int(at.Add(1)) - 1 {
					w := list[i]
					f.compare(w.a, w.b, shotW, shotH, w.ask, s.out, s.stats[:statHead+len(w.ask)/8*statRect])
				}
			})
		}
		wg.Wait()
		best = min(best, time.Since(t0))
	}
	return best
}

var crewBest = 4

func (c *check) run() {
	auto := os.Getenv("CHECK_AUTO") // Linuxでの試験用
	do := func(part string) bool { o := os.Getenv("CHECK_ONLY"); return o == "" || strings.Contains(o, part) }
	const total = 15.0
	done := 0.0
	var beat atomic.Int64
	var where atomic.Value
	step := func(title string) {
		beat.Store(time.Now().UnixNano())
		where.Store(title)
		c.set("step", title, "note", "自動で進みます。押すものはありません。終わるまで、この窓を前に出したままにしてください。", "progress", min(1, done/total))
		done++
		if auto != "" {
			fmt.Println("==", title, time.Now().Format("15:04:05"))
		}
	}
	c.machine = machine()
	b := &report{c: c}
	p := b.p
	st := c.studio
	c.set("phase", "run")
	step("何も載せずに測っています")

	// 見張り。1つの段階が長く終わらないか、途中で落ちたら、そこまでの結果を出して終わる
	quit := make(chan struct{})
	defer close(quit)
	go func() {
		for {
			select {
			case <-quit:
				return
			case <-time.After(2 * time.Second):
			}
			if time.Since(time.Unix(0, beat.Load())) > stuckLimit {
				p("\n撮影の記録\n%s", st.story())
				b.finish(fmt.Sprintf("「%v」で止まりました。ここまでの結果です", where.Load()))
				return
			}
		}
	}()
	defer func() {
		if e := recover(); e != nil {
			p("\n「%v」の途中で失敗: %v", where.Load(), e)
			p("\n撮影の記録\n%s", st.story())
			b.finish("途中で失敗しました。ここまでの結果です")
		}
	}()
	release := mygo.Power.KeepRunning("計測") // 計測のあいだ、macOSにこのアプリを眠らせない
	defer release()

	flat, flatErr := c.measure("base", "", 15*time.Second)
	if flatErr == "" && !flat.Frames {
		c.frames = c.base
	}
	if flatErr != "" {
		p("基準: 測れず。%s", flatErr)
	} else {
		p("基準: 何も載せないとき %dコマ/秒、表示倍率 %.0f、キャンバス %d×%d、描き方 %s%s、サイト分離 %s", flat.HZ, flat.DPR, flat.W, flat.H, flat.Draw, map[bool]string{true: "（WebGPUは使えず：" + flat.Why + "）"}[flat.Why != ""], isolationState())
	}
	if runtime.GOOS == "darwin" { // はじめから、くらべる大きさで撮る
		mygo.RunOnMain(func() { mygo.RawCapture(true, shotW/max(1, int(flat.DPR))) })
	}
	b.save()

	// 1. 直す前の300枚
	step("撮影用の窓を用意しています")
	n, w := st.hire(crewBest, true)
	why := ""
	if n == 0 && runtime.GOOS == "darwin" {
		why = "表示した窓では撮れず（" + w + "）。"
		n, w = st.hire(crewBest, false)
	}
	if n < crewBest {
		why += fmt.Sprintf("%d人のうち%d人だけ撮れた（%s）", crewBest, n, w)
	}
	p("\n1. 直す前の画像")
	if why != "" {
		p("- 窓の用意: %s", why)
	}
	if n == 0 {
		p("- 1枚も撮れず")
		p("\n撮影の記録\n%s", st.story())
		b.finish("画面を撮れませんでした")
		return
	}
	all := make([]int, len(st.pics))
	for i := range all {
		all[i] = i
	}
	step("本物の画面300枚を撮っています（直す前）")
	c.prev = make([]base, len(all))
	var mu sync.Mutex
	first := st.retake(all, plan{crew: crewBest, f: goFactory, tries: 3, limit: 120 * time.Second, keep: func(i int, r shot) (bool, time.Duration, error) {
		mu.Lock()
		c.prev[i] = base{px: r.px, f: r.f}
		mu.Unlock()
		return true, 0, nil
	}})
	parts := 0
	for i := range c.prev {
		c.prev[i].data = st.data(i)
		if f := c.prev[i].f; f != nil {
			parts += len(f.Marks) / 11
		}
	}
	p("- 300枚のうち%d枚を撮影: %s（元の大きさ %d×%d%s）", first.good(), secs(first.total), first.w, first.h, lost(first))
	p("- 1枚の内訳（中央の値）: 描く %.1fms、撮る %.1fms、取り出す %.1fms、キャンバス用の画像にする %.1fms", mid(first.render), mid(first.snap), mid(first.copy), mid(first.make))
	p("- 置いておく量: %dMB（圧縮なし）、部品の場所 %dか所", len(all)*shotW*shotH*4>>20, parts)
	b.save()
	c.watch()

	run := func(o order) (outcome, bool) {
		beat.Store(time.Now().UnixNano())
		if o.f.name == "" {
			o.f = goFactory
		}
		r, err := c.try(o)
		if auto != "" {
			fmt.Println("  ", o.name, o.f.name, "使う", r.linked, "第1報", secs(r.first), "全部", secs(r.whole), "撮影", secs(r.shots[0].total), secs(r.shots[1].total), "くらべる", mid(slices.Concat(r.shots[0].comp, r.shots[1].comp)), "まとめる", r.sort, err)
			r.dump()
		}
		if err != nil {
			p("- %s: 失敗。%v", o.name, err)
			c.undo(&r)
			return r, false
		}
		return r, true
	}
	bad := func(r outcome) string {
		if len(r.failed) == 0 {
			return ""
		}
		return fmt.Sprintf("、確かめられなかった%d枚（%s）", len(r.failed), r.why)
	}

	// 2. 何も変えない
	step("何も変えずに撮り直しています（まちがいが出ないか）")
	p("\n2. 何も変えずに撮り直したとき（変化ありと出たら、まちがい）")
	if do("still") {
		if r, ok := run(order{name: "何も変えない"}); ok {
			p("- 300枚: まちがい %d枚%s", len(r.all)-r.count(tNone), bad(r))
			c.undo(&r)
		}
		step("動く部分を止めずに撮って、くらべています")
		st.move = true
		if k, _ := st.hire(crewBest, st.shown); k > 0 {
			if r, ok := run(order{name: "何も変えない（動くものを止めない）"}); ok {
				p("- 動くもの（時計、音のメーター、読み込み中の点滅）を止めずに撮った場合: まちがい %d枚。上の数字は、止めて撮ったもの", len(r.all)-r.count(tNone))
				c.undo(&r)
			}
		}
		st.move = false
		st.hire(crewBest, st.shown)
	} else {
		p("- 省略")
		done++
	}
	b.save()

	// 3. 崩れだけを入れる
	step("わざと崩した画面を混ぜて、見つけられるか試しています")
	p("\n3. わざと崩した30枚を混ぜたとき（ほかの270枚はそのまま）")
	if do("spoil") {
		if r, ok := run(order{name: "わざと崩した30枚", spoil: spoils(1, 3)}); ok {
			s := r.score()
			p("- 崩れ%d枚のうち、変化ありと出た %d枚、見落とし %d枚。崩していない画面のまちがい %d枚%s", s.n, s.found+s.small, s.miss, len(r.all)-r.count(tNone)-s.found-s.small, bad(r))
			var t []string
			for _, k := range spoilKinds {
				if v := s.byKind[k.key]; v[0] > 0 {
					t = append(t, fmt.Sprintf("%s %d/%d", k.name, v[1]+v[2], v[0]))
				}
			}
			p("- 種類ごと: %s", strings.Join(t, "、"))
			for _, m := range s.missed {
				p("- 見落とし: %s", m)
			}
			c.undo(&r)
		}
	} else {
		p("- 省略")
	}
	b.save()

	// 4. 部品を直しながら、崩れも混ぜる
	p("\n4. 部品を直したとき（同時に、10枚をわざと崩した）")
	var foundAll, spoilAll, missAll int
	tell := func(r outcome) {
		s := r.score()
		foundAll, spoilAll, missAll = foundAll+s.found+s.small-s.buried, spoilAll+s.n, missAll+s.miss+s.buried
		al := r.alarms()
		changed := len(r.all) - r.count(tNone)
		line := fmt.Sprintf("- %s: 使う画面%d枚、変わった画面%d枚 → 見るべき%d組（%d枚）、予定どおり%d枚、1画素以内のずれ%d枚", r.name, r.linked, changed, len(al), r.count(tOut)+r.count(tOdd)+r.count(tLeak), r.count(tIn), r.count(tDust))
		line += fmt.Sprintf("。崩れ%d枚のうち 見るべきに出た%d枚", s.n, s.found-s.buried)
		if len(s.ranks) > 0 {
			line += fmt.Sprintf("（一番下で%d番目）", slices.Max(s.ranks))
		}
		line += fmt.Sprintf("、1画素以内のずれに出た%d枚、見落とし%d枚。崩れと関係ない組 %d%s", s.small, s.miss+s.buried, s.other, bad(r))
		p("%s", line)
		for _, m := range s.missed {
			p("  見落とし: %s", m)
		}
	}
	for k, e := range edits {
		step("直して、くらべています：" + e.name)
		if !do("edit") && !do("e-"+e.key) {
			p("- %s: 省略", e.name)
			continue
		}
		if r, ok := run(order{name: e.name, edits: edits[k : k+1], spoil: spoils(uint64(20+k), 1)}); ok {
			tell(r)
			if r.lim.n > 0 {
				p("  （押されて動いただけの部品%d個の9割は、中身が変わったとみなす線の%.0f%%以内。線は 形%.2f・色%.1f）", r.lim.n, r.lim.near*100, r.lim.edge, r.lim.color)
			}
			c.undo(&r)
		}
		b.save()
	}

	if k := many(); k > 0 { // 試験用：種を変えて何度も試す
		var sum [6]int
		for s := range k {
			for i, e := range edits {
				if !do("edit") && !do("e-"+e.key) {
					continue
				}
				r, ok := run(order{name: e.name, edits: edits[i : i+1], spoil: spoils(uint64(seedAt()+s*10+i), 1)})
				x := r.score()
				for q, v := range []int{x.n, x.found, x.small, x.miss, x.buried, x.other} {
					sum[q] += v
				}
				if ok {
					c.undo(&r)
				}
			}
		}
		fmt.Println("MANY 崩れ・見るべき・ごく小・見落とし・埋もれ・ほかの組", sum)
	}

	// 5. つながりに出ない変化
	step("つながりに出ない変化を試しています")
	p("\n5. つながりに出ない変化（曲の行を直すついでに、実行時の設定の通貨の印も変わった）")
	if do("leak") {
		if r, ok := run(order{name: "曲の行を直す＋設定も変わった", edits: edits[2:3], yen: "JPY "}); ok {
			hit := 0
			for _, v := range r.all {
				if v.tier == tLeak {
					hit++
				}
			}
			p("- 曲の行を使う画面%d枚のほかに、変わった画面を%d枚見つけた（設定を使う画面は%d枚）。見るべき%d組にまとまった%s", r.linked, hit, r.used, len(r.alarms()), bad(r))
			c.undo(&r)
		}
	} else {
		p("- 省略")
	}
	b.save()

	// 6. 速さ
	p("\n6. 直してから結果が出るまで（ボタンの角の丸み。崩れなし）")
	step("GoとBloodで、直してから結果が出るまでを測っています")
	fs := []factory{goFactory}
	if bloodErr == nil {
		blood := bloodFactory()
		fs = []factory{goFactory, blood, blood, goFactory}
	}
	if do("speed") {
		type sum struct{ first, whole, comp, sort []float64 }
		by := map[string]*sum{"Go": {}, "Blood": {}}
		for _, f := range fs {
			if r, ok := run(order{name: edits[0].name, edits: edits[:1], f: f}); ok {
				s := by[f.name]
				s.first, s.whole = append(s.first, r.first.Seconds()), append(s.whole, r.whole.Seconds())
				t := 0.0
				for _, x := range slices.Concat(r.shots[0].comp, r.shots[1].comp) {
					t += x
				}
				s.comp, s.sort = append(s.comp, t), append(s.sort, float64(r.sort.Microseconds())/1000)
				c.undo(&r)
			}
		}
		avg := func(a []float64) (t float64) {
			for _, x := range a {
				t += x / float64(len(a))
			}
			return
		}
		for _, n := range []string{"Go", "Blood"} {
			if s := by[n]; len(s.first) > 0 {
				p("- %s: 使っている200枚の結果 %.2f秒、300枚全部 %.2f秒（%d回の平均）。うち、くらべる計算は300枚の合計で%.0fms（%d本で分担）、まとめるのは%.1fms", n, avg(s.first), avg(s.whole), len(s.first), avg(s.comp), runtime.NumCPU(), avg(s.sort))
			}
		}
	} else {
		p("- 省略")
	}
	b.save()

	step("最後の見本を作っています：ボタンの丸みを変え、10枚を崩します")
	last, ok := run(order{name: edits[0].name, edits: edits[:1], spoil: spoils(20, 1), keep: true})
	p("\n7. くらべる計算だけの速さ（本物の画面300組。入力・手順・担当の数は同じ）")
	step("GoとBloodで、くらべる計算だけを測っています")
	if bloodErr != nil {
		p("- Bloodの部品を読み込めず: %v", bloodErr)
	} else if ok && do("speed") {
		list := make([]work, 0, len(last.all))
		for _, v := range last.all {
			list = append(list, work{c.prev[v.i].px, v.px, v.ask})
		}
		blood := bloodFactory()
		same := 0
		x, y := newSheet(maxParts), newSheet(maxParts)
		for _, w := range list {
			n := statHead + len(w.ask)/8*statRect
			s, t := &sheet{x.out, x.stats[:n]}, &sheet{y.out, y.stats[:n]}
			if compareGo(w.a, w.b, shotW, shotH, w.ask, s.out, s.stats) == compareBlood(w.a, w.b, shotW, shotH, w.ask, t.out, t.stats) && s.same(t) {
				same++
			}
		}
		cpus := runtime.NumCPU()
		d := 800 * time.Millisecond
		versus := func(threads int) (v pair) { // Go→Blood→Blood→Go の順に測り、順番の有利不利をならす
			v.goN += race(goFactory, list, threads, d)
			v.bloodN += race(blood, list, threads, d) + race(blood, list, threads, d)
			v.goN += race(goFactory, list, threads, d)
			return pair{v.goN / 2, v.bloodN / 2}
		}
		p("- 担当1本: %s", versus(1).line())
		p("- 担当%d本: %s", cpus, versus(cpus).line())
		g, l := sweep(goFactory, list, cpus), sweep(blood, list, cpus)
		p("- 300組を全部くらべ終わるまで（担当%d本）: Go %.0fms、Blood %.0fms", cpus, float64(g.Microseconds())/1000, float64(l.Microseconds())/1000)
		p("- 結果の一致: %d組のうち%d組が完全に同じ", len(list), same)
	} else {
		p("- 省略")
	}
	for _, v := range last.all {
		if v.all == 0 {
			v.px = nil
		}
	}
	for t0 := time.Now(); st.wait.Load() > 0 && time.Since(t0) < 60*time.Second; {
		time.Sleep(200 * time.Millisecond)
	}
	p("\n8. 撮影の記録")
	p("%s", st.story())
	head := "計測が終わりました"
	if spoilAll > 0 {
		head = fmt.Sprintf("部品を直しながら入れた崩れ%d枚のうち、%d枚を見つけました（見落とし%d枚）", spoilAll, foundAll, missAll)
	}
	b.finish(head)
	runtime.GC()
	if auto != "" { // 試験用
		if os.Getenv("CHECK_STAY") == "" {
			os.Exit(0)
		}
		st.hire(0, true) // Linuxでは撮影係の窓が手前に残るので片づける
	}
}

func many() int { n, _ := strconv.Atoi(os.Getenv("CHECK_MANY")); return n }

// watch は、キャンバスを開き、画像がそろうのを待つ。
func (c *check) watch() {
	c.remake()
	time.Sleep(300 * time.Millisecond)
	drain(c.hellos)
	c.open("free", "ahead")
	select {
	case <-c.hellos:
	case <-time.After(15 * time.Second):
	}
	_ = c.shown()
}

func lost(s shootStats) string {
	t := ""
	if s.redo > 0 {
		t += fmt.Sprintf("、やり直し%d回", s.redo)
	}
	if len(s.skip) > 0 {
		t += fmt.Sprintf("、撮れずに飛ばした%d枚（%s）", len(s.skip), s.why)
	}
	return t
}

// dump は試験用。見るべき組と、崩れの当たり外れを書き出す。
func (r *outcome) dump() {
	for k, a := range r.alarms() {
		mark := ""
		for _, v := range r.all {
			if slices.Contains(a.IDs, v.i) && v.spoiled != "" {
				mark += " [" + r.spoil[v.i] + " " + v.spoiled + "]"
			}
		}
		fmt.Printf("     %d. %s %s %s ×%d %.1f%s\n", k+1, a.Tier, a.Name, a.Why, len(a.IDs), a.Score, mark)
	}
	s := r.score()
	if s.n > 0 {
		fmt.Printf("     崩れ%d 見るべき%d ごく小%d 見落とし%d 埋もれ%d ほかの組%d %v\n", s.n, s.found, s.small, s.miss, s.buried, s.other, s.missed)
	}
}

func seedAt() int {
	if n, err := strconv.Atoi(os.Getenv("CHECK_SEED")); err == nil {
		return n
	}
	return 1000
}
