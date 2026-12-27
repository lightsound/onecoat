package main

import (
	"errors"
	"fmt"
	"math/rand/v2"
	"os"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"
)

type edit struct{ key, name, file, from, to string }

var edits = []edit{
	{"Button", "ボタンの角の丸みを変える", "src/ui/Button.css", "border-radius: 999px", "border-radius: 6px"},
	{"big", "ボタンの高さを変える", "src/ui/Button.css", "padding: 10px 18px", "padding: 15px 18px"},
	{"TrackRow", "曲の行のすき間を広げる", "src/ui/TrackRow.css", "gap: 16px; padding: 10px 12px", "gap: 28px; padding: 10px 24px"},
	{"tokens", "共通の色を変える", "src/ui/tokens.css", "--accent: #e8481c", "--accent: #1d5fd1"},
}

// 崩れの種類。1枚に1つ入れる
var spoilKinds = []struct{ key, name string }{
	{"long", "文字のはみ出し"}, {"wrap", "変な折り返し"}, {"shift", "8画素のずれ"}, {"lap", "重なり"}, {"gone", "消えた部品"},
	{"tint", "文字の色"}, {"dim", "少し暗い部品"}, {"bold", "文字の太さ"}, {"size", "文字の大きさ"}, {"shift1", "1画素のずれ"},
}

// spoils は、崩れを1種類につき per 枚、ばらばらの画面に割り当てる。
func spoils(seed uint64, per int) map[int]string {
	r := rand.New(rand.NewPCG(seed, 6))
	m := map[int]string{}
	at := r.Perm(pages * scenes * seeds)
	for k := range per * len(spoilKinds) {
		m[at[k]] = fmt.Sprintf("%s:%d", spoilKinds[k%len(spoilKinds)].key, r.IntN(1000))
	}
	return m
}

// order は、1回の「直して、くらべる」の頼み方。
type order struct {
	name  string
	edits []edit
	yen   string
	spoil map[int]string
	f     factory
	keep  bool // 終わっても元に戻さず、全部の画像を残す
}

type outcome struct {
	order
	linked       int
	all          []*verdict
	cards        []*card
	first, whole time.Duration // 直してから、結果がキャンバスに出るまで
	shots        [2]shootStats
	lim          limits
	sort         time.Duration // 仲間はずれ探しと、まとめるのにかかった時間
	used         int           // 実行時の設定を使っている画面（答え合わせ用）
	failed       []int         // 撮れなかった、または、くらべられなかった画面
	why          string
}

// ownersOf は、直したファイルから、どの部品が変わるはずかを出す。CSSなら、それを読み込んでいる部品。
func (g *graph) ownersOf(p string) (out []string) {
	short := func(p string) string { return strings.TrimSuffix(strings.TrimPrefix(p, "src/"), ".js") }
	if strings.HasSuffix(p, ".js") {
		return []string{short(p)}
	}
	for q, f := range g.files {
		if slices.Contains(f.deps, p) {
			out = append(out, short(q))
		}
	}
	slices.Sort(out)
	return
}

func broken(i int) bool { // 試験用：わざと、くらべるのを失敗させる
	return slices.Contains(strings.Split(os.Getenv("CHECK_BREAK"), ","), strconv.Itoa(i+1))
}

// try は、部品を直し、使っている画面を先に、残りの画面をあとに撮り直して、前の画像とくらべる。
func (c *check) try(o order) (r outcome, err error) {
	st := c.studio
	r.order = o
	drain(c.drawn)
	t0 := time.Now()
	q := request{linked: map[int]bool{}}
	for _, e := range o.edits {
		if _, _, _, err = st.graph.edit(e.file, e.from, e.to); err != nil {
			return
		}
		q.owners = append(q.owners, st.graph.ownersOf(e.file)...)
		q.dir = hueOf(e.from, e.to)
	}
	var first, rest []int
	st.mu.Lock()
	for i := range st.pics {
		p := &st.pics[i]
		if e := st.graph.entry[p.name]; e != p.E {
			p.E = e
			q.linked[i] = true
			first = append(first, i)
		} else {
			rest = append(rest, i)
		}
		p.Spoil, p.Yen = o.spoil[i], o.yen
	}
	st.found = map[string]any{"title": o.name, "stage": "first", "wait": true}
	st.viewing = nil
	st.ring()
	st.mu.Unlock()
	r.linked = len(first)
	// 直す前の画像がない画面は、くらべられないので撮らない
	miss := func(i int) bool { return c.prev[i].px == nil }
	for _, ids := range []*[]int{&first, &rest} {
		for _, i := range *ids {
			if miss(i) {
				r.failed, r.why = append(r.failed, i), "直す前の画像がない"
			}
		}
		*ids = slices.DeleteFunc(*ids, miss)
	}

	var mu sync.Mutex
	pool := sync.Pool{New: func() any { return newSheet(maxParts) }}
	keep := func(i int, s shot) (changed bool, took time.Duration, err error) {
		defer func() {
			if e := recover(); e != nil {
				changed, err = true, fmt.Errorf("くらべる途中で失敗（%v）", e)
			}
		}()
		if c.prev[i].px == nil {
			return true, 0, errors.New("直す前の画像がない")
		}
		if broken(i) {
			panic("わざと失敗")
		}
		p := pool.Get().(*sheet)
		defer pool.Put(p)
		v, took := measure(i, st.pics[i].name, c.prev[i], s, q, o.f, p)
		if s.f != nil && s.f.Spoiled != nil {
			v.spoiled = s.f.Spoiled.What
		}
		if o.keep {
			v.px = s.px
		}
		mu.Lock()
		defer mu.Unlock()
		r.all = append(r.all, &v)
		if s.f != nil && s.f.Used {
			r.used++
		}
		return v.all > 0, took, nil
	}
	pl := plan{crew: crewBest, f: o.f, tries: 3, limit: 90 * time.Second, keep: keep}
	for k, ids := range [][]int{first, rest} {
		if len(ids) > 0 {
			r.shots[k] = st.retake(ids, pl)
			r.failed = append(append(r.failed, r.shots[k].skip...), r.shots[k].odd...)
			if w := r.shots[k].why; w != "" {
				r.why = w
			}
			if r.shots[k].good() == 0 {
				return r, errors.New("1枚も撮れなかった（" + r.shots[k].why + "）")
			}
		} else if k == 0 {
			continue
		}
		t := time.Now()
		slices.SortFunc(r.all, func(a, b *verdict) int { return a.i - b.i })
		r.lim = settle(r.all)
		r.cards = sortCards(r.all, func(i int) string { return st.pics[i].name })
		r.sort = max(r.sort, time.Since(t))
		c.publish(&r, k == 1)
		if err = c.shown(); err != nil {
			return
		}
		if k == 0 {
			r.first = time.Since(t0)
		} else {
			r.whole = time.Since(t0)
		}
	}
	if len(first) == 0 {
		r.first = r.whole
	}
	return
}

// shown は、いままでの変化がキャンバスに出終わるのを待つ。
func (c *check) shown() error {
	c.studio.mu.Lock()
	goal := c.studio.seq
	c.studio.mu.Unlock()
	limit := time.After(20 * time.Second)
	for {
		select {
		case m := <-c.drawn:
			if m.Seq >= goal {
				return nil
			}
		case m := <-c.results:
			if m.Error != "" {
				return errors.New(m.Error)
			}
		case <-limit:
			return errors.New("キャンバスに出し終わらない")
		}
	}
}

// undo は、直した所を元に戻し、キャンバスの画像も直す前のものに戻す。
func (c *check) undo(r *outcome) {
	st := c.studio
	for _, e := range r.edits {
		_, _, _, _ = st.graph.edit(e.file, e.to, e.from)
	}
	st.mu.Lock()
	for i := range st.pics {
		p := &st.pics[i]
		p.E, p.Spoil, p.Yen = st.graph.entry[p.name], "", ""
	}
	st.found, st.viewing = nil, nil
	st.mu.Unlock()
	back := func(i int) {
		if c.prev[i].data != nil {
			st.put(i, c.prev[i].data)
		}
	}
	for _, v := range r.all {
		if v.all > 0 {
			back(v.i)
		}
		v.px = nil
	}
	for _, i := range r.failed {
		back(i)
	}
	c.mu.Lock()
	c.now = nil
	c.mu.Unlock()
	st.mu.Lock()
	st.ring()
	st.mu.Unlock()
}

func (r *outcome) count(t tier) (n int) {
	for _, v := range r.all {
		if v.tier == t {
			n++
		}
	}
	return
}

func (r *outcome) alarms() (cs []*card) {
	for _, k := range r.cards {
		if k.Tier.alarm() {
			cs = append(cs, k)
		}
	}
	return
}

// publish は、結果をキャンバスと一覧に出す。
func (c *check) publish(r *outcome, all bool) {
	type spot struct {
		T tier   `json:"t"`
		B []box  `json:"b,omitempty"`
		N int    `json:"n,omitempty"` // 一覧での番号
		A string `json:"a,omitempty"` // わざと崩した所の答え
	}
	pics := map[int]spot{}
	for _, v := range r.all {
		if v.tier != tNone || v.spoiled != "" {
			pics[v.i] = spot{T: v.tier, B: v.boxes, A: v.spoiled}
		}
	}
	for k, a := range r.alarms() {
		p := pics[a.Rep]
		p.N = k + 1
		pics[a.Rep] = p
	}
	cards := r.cards[:min(len(r.cards), 80)]
	stage := map[bool]string{true: "all", false: "first"}[all]
	c.mu.Lock()
	c.now = r
	c.mu.Unlock()
	st := c.studio
	st.mu.Lock()
	st.found = map[string]any{"title": r.name, "stage": stage, "pics": pics, "cards": cards, "n": len(r.all), "linked": r.linked, "spoiled": len(r.spoil),
		"count": map[tier]int{tNone: r.count(tNone), tIn: r.count(tIn), tDust: r.count(tDust), tOut: r.count(tOut), tOdd: r.count(tOdd), tLeak: r.count(tLeak)}, "failed": len(r.failed)}
	st.ring()
	n := st.seq
	st.mu.Unlock()
	c.set("found", n)
}

// shotOf は、見くらべる画面に出す画像。
func (c *check) shotOf(side string, i int) []byte {
	if i < 0 || i >= len(c.prev) {
		return nil
	}
	if side == "before" {
		return c.prev[i].px
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.now == nil {
		return nil
	}
	for _, v := range c.now.all {
		if v.i == i {
			if v.px == nil { // 変わっていない
				return c.prev[i].px
			}
			return v.px
		}
	}
	return nil
}

func (c *check) lookAt(i, card string) {
	var look any
	if n, err := strconv.Atoi(i); err == nil && n >= 0 && n < len(c.prev) {
		k, _ := strconv.Atoi(card)
		look = map[string]int{"i": n, "card": k}
	}
	c.studio.mu.Lock()
	c.studio.viewing = look
	c.studio.ring()
	c.studio.mu.Unlock()
}

func (c *check) handEdit(key string, spoil bool) {
	i := slices.IndexFunc(edits, func(e edit) bool { return e.key == key })
	if i < 0 {
		return
	}
	if len(c.prev) == 0 {
		c.set("edit", "直す前の画像が撮れていないので、試せません。")
		return
	}
	c.set("edit", "直して、くらべています…")
	c.mu.Lock()
	old := c.now
	c.mu.Unlock()
	if old != nil {
		c.undo(old)
	}
	o := order{name: edits[i].name, edits: edits[i : i+1], f: goFactory}
	if spoil {
		o.spoil = spoils(uint64(time.Now().UnixNano()), 1)
	}
	r, err := c.try(o)
	if err != nil {
		c.set("edit", "うまくいきませんでした："+err.Error())
		return
	}
	c.set("edit", fmt.Sprintf("使っている%d枚の結果は%s、300枚全部は%sで出ました。", r.linked, secs(r.first), secs(r.whole)))
}

// score は、わざと入れた崩れを見つけられたかを数える。
type score struct {
	n, found, small, miss, lost, buried int
	missed                              []string
	byKind                              map[string][3]int // 入れた数、見るべき、ごく小さいずれ
	ranks                               []int
	other                               int // 崩れのない画面だけのカード
}

func (r *outcome) score() (s score) {
	s.byKind = map[string][3]int{}
	at := map[int]*verdict{}
	for _, v := range r.all {
		at[v.i] = v
	}
	spot, size := map[int]int{}, map[int]int{}
	for k, a := range r.alarms() {
		hit := false
		for _, i := range a.IDs {
			spot[i], size[i] = k+1, len(a.IDs)
			hit = hit || r.spoil[i] != "" && at[i] != nil && at[i].spoiled != ""
		}
		if !hit {
			s.other++
		}
	}
	ids := make([]int, 0, len(r.spoil))
	for i := range r.spoil {
		ids = append(ids, i)
	}
	slices.Sort(ids)
	for _, i := range ids {
		v := at[i]
		if v == nil {
			s.lost++
			continue
		}
		if v.spoiled == "" {
			continue // 崩せる要素がなかった
		}
		kind, _, _ := strings.Cut(r.spoil[i], ":")
		b := s.byKind[kind]
		b[0]++
		s.n++
		switch {
		case v.tier.alarm():
			s.found++
			b[1]++
			s.ranks = append(s.ranks, spot[i])
			if size[i] > 3 {
				s.buried++
				s.missed = append(s.missed, fmt.Sprintf("%d枚目 %s %s（%d枚のまとまりの中）", i+1, kindName(kind), v.spoiled, size[i]))
			}
		case v.tier == tDust:
			s.small++
			b[2]++
		default:
			s.miss++
			s.missed = append(s.missed, fmt.Sprintf("%d枚目 %s %s（%s）", i+1, kindName(kind), v.spoiled, map[bool]string{true: "予定どおりに入った", false: "変化なし"}[v.tier == tIn]))
		}
		s.byKind[kind] = b
	}
	slices.Sort(s.ranks)
	return
}

func kindName(k string) string {
	for _, s := range spoilKinds {
		if s.key == k {
			return s.name
		}
	}
	return k
}
