package main

import (
	"fmt"
	"math"
	"math/bits"
	"slices"
	"strings"
	"time"
)

// 見分け係。前と後の画像をくらべた数字と、部品の場所から、「見るべき変化」と「予定どおりの変化」を分け、似たものをまとめる。
// この中の数字は、すべて仮の選び。

// facts は、撮るときに画面の中から届く、部品の場所など。
type facts struct {
	Names []string `json:"names"` // 「部品のファイル|class」
	Marks []int32  `json:"marks"` // 部品1つにつき11個の並び（stage.tsx の facts を見る）
	Over  []struct {
		K string   `json:"k"`
		T string   `json:"t"`
		B [4]int32 `json:"b"`
	} `json:"over"` // 入りきらない文字
	Used    bool `json:"used"` // 実行時の設定を使ったか（答え合わせ用）
	Spoiled *struct {
		What string   `json:"what"`
		At   [4]int32 `json:"at"`
	} `json:"spoiled"` // わざと崩した所（答え合わせ用）
}

type box [4]int32

func (b box) trim() box { return box{b[0] + 1, b[1] + 1, b[2] - 2, b[3] - 2} }

// base は、直す前の1枚。
type base struct {
	px   []byte
	f    *facts
	data []byte // キャンバスに出す画像
}

// request は、何を直したか。
type request struct {
	owners []string // 直した部品のファイル（ui/Button など）
	dir    [3]int32 // 頼んだ色の変わり方。色の変更でなければ0
	linked map[int]bool
}

type inst struct { // 前と後で組にした部品1つ
	kind   string
	own    bool // 直した部品
	within bool // 直した部品の中にある、別の部品
	lost   bool // 前か後の片方にしかない
	small  bool
	b, a   box
	feat   [feats]float64
	score  float64 // 1を超えたら、ほかと違う
	why    string
}

type tier string

const (
	tNone tier = "none" // 変化なし
	tIn   tier = "in"   // 直した部品の中だけ（予定どおり）
	tDust tier = "dust" // 1画素以内のずれだけ
	tOut  tier = "out"  // 部品の外まで変わった
	tOdd  tier = "odd"  // 部品の中だが、ほかと変わり方が違う。または文字が入りきらなくなった
	tLeak tier = "leak" // つながりがないのに変わった
)

func (t tier) alarm() bool { return t == tOut || t == tOdd || t == tLeak }

type verdict struct {
	i                      int
	name                   string
	tier                   tier
	why                    string
	linked                 bool
	hard, soft, all, inner int
	spots                  []box // 変わった場所のかたまり
	overs                  []box
	boxes                  []box
	mask                   [10]uint64 // 30×20に粗くした、変わった場所
	insts                  []inst
	ask                    []int32
	moved                  bool // 押されて動いただけ
	strange                bool // 1つだけ違う変わり方をした部品がある
	over                   string
	px                     []byte
	spoiled                string
}

func hueOf(from, to string) (d [3]int32) {
	var a, b [3]int32
	if n, _ := fmt.Sscanf(from[max(0, strings.LastIndex(from, "#")):], "#%02x%02x%02x", &a[0], &a[1], &a[2]); n != 3 {
		return
	}
	if n, _ := fmt.Sscanf(to[max(0, strings.LastIndex(to, "#")):], "#%02x%02x%02x", &b[0], &b[1], &b[2]); n != 3 {
		return
	}
	for c := range 3 {
		d[c] = b[c] - a[c]
	}
	return
}

// part は、画面の中の部品1つ。
type part struct {
	name   string
	at     box // 720×480での場所
	x, y   float64
	w, h   float64 // 元の画面での位置と大きさ
	within int     // 直した部品の中にあるなら、その番号。なければ-1
}

// list は、直した部品と、それ以外で中に別の部品がないものを、画面に出てくる順に返す。
func (f *facts) list(owners []string) (own, rest []part) {
	if f == nil {
		return
	}
	const step = 11
	n := len(f.Marks) / step
	all, mine := make([]part, n), make([]bool, n)
	for k := range n {
		m := f.Marks[k*step:]
		if m[0] < 0 || int(m[0]) >= len(f.Names) || m[6] >= int32(k) {
			return nil, nil
		}
		p := part{name: f.Names[m[0]], at: box(m[1:5]), x: float64(m[7]) / 2, y: float64(m[8]) / 2, w: float64(m[9]) / 2, h: float64(m[10]) / 2, within: -1}
		file, _, _ := strings.Cut(p.name, "|")
		mine[k] = slices.Contains(owners, file)
		if up := int(m[6]); up >= 0 {
			if p.within = all[up].within; mine[up] {
				p.within = up
			}
		}
		all[k] = p
		if mine[k] {
			own = append(own, p)
		} else if m[5] == 1 {
			if p.within >= 0 { // 直した部品の中にあるなら、その部品から見た位置で数える
				q := all[p.within]
				p.x, p.y, p.name = p.x-q.x, p.y-q.y, p.name+"<"+q.name
			}
			rest = append(rest, p)
		}
	}
	return
}

// couple は、前と後の部品を、名前ごとに出てくる順で組にする。
func couple(b, a []part, own bool, add func(inst)) {
	x, y := map[string][]part{}, map[string][]part{}
	var names []string
	for k, l := range [][]part{b, a} {
		m := []map[string][]part{x, y}[k]
		for _, p := range l {
			if x[p.name] == nil && y[p.name] == nil {
				names = append(names, p.name)
			}
			m[p.name] = append(m[p.name], p)
		}
	}
	for _, n := range names {
		for j := range max(len(x[n]), len(y[n])) {
			p := inst{kind: n, own: own, lost: j >= len(x[n]) || j >= len(y[n])}
			if p.lost && !own { // 画面の下から押し出された分など
				break
			}
			var q, r part
			if j < len(x[n]) {
				q = x[n][j]
			}
			if j < len(y[n]) {
				r = y[n][j]
			}
			p.b, p.a, p.within = q.at, r.at, q.within >= 0
			p.feat[4], p.feat[5], p.feat[6], p.feat[7] = r.x-q.x, r.y-q.y, r.w-q.w, r.h-q.h
			add(p)
		}
	}
}

const maxParts = 250 // 1枚で見る部品の数の上限

// measure は1枚をくらべて、数字を集める。どの種類の変化かは、全部そろってから settle で決める。
func measure(i int, name string, b base, r shot, q request, f factory, s *sheet) (v verdict, took time.Duration) {
	v.i, v.name, v.linked = i, name, q.linked[i]
	ask := []int32{0, 0, 0, 0}
	if v.linked {
		copy(ask, q.dir[:])
	}
	if v.linked && q.dir == [3]int32{} { // 色だけの変更は、場所ではなく、色の変わり方で予定どおりかを見る
		add := func(p inst) {
			if !p.own { // 位置は丸めてあるので、ふちの1画素は数えない
				p.b, p.a = p.b.trim(), p.a.trim()
			}
			if len(v.insts) < maxParts {
				v.insts = append(v.insts, p)
				ask = append(append(ask, p.b[:]...), p.a[:]...)
			}
		}
		o1, r1 := b.f.list(q.owners)
		o2, r2 := r.f.list(q.owners)
		couple(o1, o2, true, add)
		ask[3] = int32(len(v.insts))
		couple(r1, r2, false, add)
	}
	v.ask = ask
	stats := s.stats[:statHead+len(v.insts)*statRect]
	t0 := time.Now()
	v.all = f.compare(b.px, r.px, shotW, shotH, ask, s.out, stats)
	took = time.Since(t0)
	if v.all < 0 {
		panic(fmt.Sprintf("くらべる計算が %d を返した", v.all))
	}
	if v.over = newOver(b.f, r.f, &v); v.all == 0 && v.over == "" {
		v.insts = nil
		return
	}
	v.px = r.px
	v.hard, v.soft, v.inner = int(stats[2]), int(stats[1]), int(stats[5]+stats[6])
	for k := range v.insts {
		p, z := &v.insts[k], stats[statHead+k*statRect:]
		ab, aa := float64(z[0])+1, float64(z[6])+1
		p.small = z[0] < 40 || z[6] < 40
		p.feat[0] = math.Log2((float64(z[7])/aa + 2) / (float64(z[1])/ab + 2))
		for c := range 3 {
			p.feat[1+c] = float64(z[8+c])/aa - float64(z[2+c])/ab
		}
	}
	planes, cells := cellsX*cellsY, s.out[shotW*shotH:]
	on := make([]bool, planes)
	for c := range planes {
		hard, soft := cells[c] > 0, cells[planes+c] > 0
		on[c] = hard || (soft && v.hard < 4)
		if hard || soft {
			v.paint(c%cellsX/3, c/cellsX/3)
		}
	}
	v.spots = regions(on)
	return
}

func (v *verdict) paint(x, y int) {
	if x >= 0 && x < 30 && y >= 0 && y < 20 {
		n := y*30 + x
		v.mask[n/64] |= 1 << (n % 64)
	}
}

// newOver は、直したあとに初めて入りきらなくなった文字を探す。
func newOver(b, a *facts, v *verdict) string {
	if a == nil || b == nil {
		return ""
	}
	had := map[string]int{}
	for _, o := range b.Over {
		had[o.K+"|"+o.T]++
	}
	n, first := 0, ""
	for _, o := range a.Over {
		if had[o.K+"|"+o.T]--; had[o.K+"|"+o.T] >= 0 || strings.HasPrefix(o.K, "screens/") {
			continue
		}
		if n++; n == 1 {
			first = o.T
		}
		if n <= 4 {
			v.overs = append(v.overs, o.B)
		}
		for y := o.B[1] / 24; y <= (o.B[1]+o.B[3])/24; y++ {
			for x := o.B[0] / 24; x <= (o.B[0]+o.B[2])/24; x++ {
				v.paint(int(x), int(y))
			}
		}
	}
	if n == 0 {
		return ""
	}
	return "文字が入りきらない「" + clip(first, 12) + "」" + map[bool]string{true: fmt.Sprintf("ほか%d か所", n-1)}[n > 1]
}

// regions は、変わったマスのかたまりを四角にする。大きい順に6つまで。
func regions(on []bool) (out []box) {
	seen := make([]bool, len(on))
	type part struct {
		b box
		n int
	}
	var list []part
	for s := range on {
		if !on[s] || seen[s] {
			continue
		}
		q, x0, y0, x1, y1, n := []int{s}, cellsX, cellsY, 0, 0, 0
		seen[s] = true
		for len(q) > 0 {
			c := q[len(q)-1]
			q = q[:len(q)-1]
			x, y := c%cellsX, c/cellsX
			x0, y0, x1, y1, n = min(x0, x), min(y0, y), max(x1, x+1), max(y1, y+1), n+1
			for yy := max(0, y-2); yy < min(cellsY, y+3); yy++ {
				for xx := max(0, x-2); xx < min(cellsX, x+3); xx++ {
					if d := yy*cellsX + xx; on[d] && !seen[d] {
						seen[d] = true
						q = append(q, d)
					}
				}
			}
		}
		list = append(list, part{box{int32(x0 * 8), int32(y0 * 8), int32((x1 - x0) * 8), int32((y1 - y0) * 8)}, n})
	}
	slices.SortFunc(list, func(a, b part) int { return b.n - a.n })
	for _, p := range list[:min(6, len(list))] {
		out = append(out, p.b)
	}
	return
}

// 数字の意味。順に、りんかくの量の増減、色の平均の変化3つ、位置のずれ2つ、大きさの変化2つ
const feats = 8

// 仲間はずれとみなす差の、一番小さい値
var oddFloor = [feats]float64{.45, 14, 14, 14, 9999, 9999, 1.4, 1.4} // 直した部品どうし（場所は、画面ごとの動き方で見る）
var innerFloor = [feats]float64{9, 999, 999, 999, .9, .9, .9, .9}    // 直した部品の中の、別の部品どうし
const edgeFloor, colorFloor = .2, 1.5                                // 直していない部品の中身

func wordOf(d int) string {
	return [feats]string{"中身", "色", "色", "色", "場所", "場所", "大きさ", "大きさ"}[d]
}

// 一覧に出すときの、部品の呼び名
var callName = map[string]string{"Text": "文字", "Cover": "カバー画像", "Button": "ボタン", "Badge": "札", "Icon": "アイコン", "IconButton": "丸いボタン", "Avatar": "人の印", "TrackRow": "曲の行", "Field": "入力欄", "Waveform": "波形", "Bars": "棒グラフ", "Meter": "音のメーター", "Skeleton": "読み込み中の印"}

func short(kind string) string {
	file, _, _ := strings.Cut(kind, "|")
	file = file[strings.LastIndexByte(file, '/')+1:]
	if n := callName[file]; n != "" {
		return n
	}
	return file
}

// tidy は、示す四角を、実際に変わった場所まで絞り、重なったものを省く。
func tidy(parts, spots []box) (out []box) {
	hit := func(a, b box) (box, int32) {
		x0, y0, x1, y1 := max(a[0], b[0]), max(a[1], b[1]), min(a[0]+a[2], b[0]+b[2]), min(a[1]+a[3], b[1]+b[3])
		if x1 <= x0 || y1 <= y0 {
			return box{}, 0
		}
		return box{x0, y0, x1 - x0, y1 - y0}, (x1 - x0) * (y1 - y0)
	}
	add := func(b box) {
		for _, o := range out {
			if _, n := hit(o, b); n*10 >= min(o[2]*o[3], b[2]*b[3])*6 {
				return
			}
		}
		if len(out) < 6 {
			out = append(out, b)
		}
	}
	for _, p := range parts {
		best, most := p, int32(0)
		for _, s := range spots {
			if b, n := hit(p, s); n > most {
				best, most = b, n
			}
		}
		add(best)
	}
	for _, s := range spots {
		add(s)
	}
	return
}

func (p *inst) blame(score float64, why string) {
	if score > 1 && score > p.score {
		p.score, p.why = score, why
	}
}

func (p *inst) inks() (edge, color float64) {
	return math.Abs(p.feat[0]), max(math.Abs(p.feat[1]), math.Abs(p.feat[2]), math.Abs(p.feat[3]))
}

func (p *inst) still() bool { return p.feat[4] == 0 && p.feat[5] == 0 && p.b == p.a }

func rank(a []float64, q float64) float64 {
	if len(a) == 0 {
		return 0
	}
	b := slices.Sorted(slices.Values(a))
	return b[int(q*float64(len(b)-1))]
}

// limits は、直していない部品の中身が変わったとみなす線。
type limits struct {
	edge, color float64
	n           int     // もとにした、動いただけの部品の数
	near        float64 // その9割が、線のどこまで近づいたか
}

// settle は、全部の画面の数字を見くらべて、1枚ずつ、どの種類の変化かを決める。
func settle(all []*verdict) (lim limits) {
	var edges, colors []float64
	pool := map[string][]*inst{}
	type step struct {
		name string
		kind string
		d    [4]int
	}
	steps := map[step]map[int]bool{} // 同じ画面の種類で、同じ動き方をした部品がある画面
	pushed := map[string]map[int]bool{}
	fewer := map[string]map[int]bool{} // 直した部品の数が変わった画面
	mark := func(m map[string]map[int]bool, v *verdict) {
		if m[v.name] == nil {
			m[v.name] = map[int]bool{}
		}
		m[v.name][v.i] = true
	}
	stepOf := func(v *verdict, p *inst) step {
		s := step{name: v.name}
		for k := range 4 {
			s.d[k] = int(math.Round(p.feat[4+k]))
		}
		return s
	}
	for _, v := range all {
		for k := range v.insts {
			p := &v.insts[k]
			if p.score, p.why = 0, ""; p.lost {
				mark(fewer, v)
				continue
			}
			if p.own || p.within {
				pool[p.kind] = append(pool[p.kind], p)
			}
			if !p.own && !p.still() && !p.small {
				e, c := p.inks()
				edges, colors = append(edges, e), append(colors, c)
			}
			if !p.within {
				s := stepOf(v, p)
				if steps[s] == nil {
					steps[s] = map[int]bool{}
				}
				steps[s][v.i] = true
				if s.d != [4]int{} {
					mark(pushed, v)
				}
			}
		}
	}
	// 動いただけの部品でも、にじみ方で少し数字が動く。その9割が収まる幅の3倍までは、中身は同じとみなす
	lim = limits{edgeFloor, colorFloor, len(edges), 0}
	if len(edges) >= 40 {
		e, c := rank(edges, .9), rank(colors, .9)
		lim.edge, lim.color = max(lim.edge, 3*e), max(lim.color, 3*c)
		lim.near = max(e/lim.edge, c/lim.color)
	}
	for _, ps := range pool {
		floor := oddFloor
		if !ps[0].own {
			floor = innerFloor
		}
		for d := range feats {
			x := make([]float64, len(ps))
			for k, p := range ps {
				x[k] = p.feat[d]
			}
			m := mid(x)
			for k := range x {
				x[k] = math.Abs(x[k] - m)
			}
			limit := max(floor[d], 5*mid(x)) // ばらつきが大きい部品では、その分だけ甘くする
			for _, p := range ps {
				p.blame(math.Abs(p.feat[d]-m)/limit, short(p.kind)+"の"+wordOf(d)+"の変わり方が、ほかと違う")
			}
		}
	}
	for _, v := range all {
		if v.all == 0 && v.over == "" {
			v.tier = tNone
			continue
		}
		best := 1.0
		v.boxes, v.strange = nil, false
		sizes, moves := false, 0
		for k := range v.insts {
			p := &v.insts[k]
			if p.own && p.lost && len(fewer[v.name]) <= 2 { // 何枚も同じように減っていれば、下に押し出されただけ
				p.blame(9, short(p.kind)+"の数が変わった")
			}
			if !p.own && !p.small {
				e, c := p.inks()
				p.blame(max(e/lim.edge, c/lim.color), "直していない"+short(p.kind)+"の見た目が変わった")
			}
			if !p.within && !p.lost {
				s := stepOf(v, p)
				if s.d != [4]int{} {
					if !p.own {
						moves++
						sizes = sizes || s.d[2] != 0 || s.d[3] != 0
					}
					// 同じ種類の画面が3枚以上動いているのに、この画面だけの動き方をしている。直した部品そのものなら、1枚だけでも見せる
					if len(steps[s]) == 1 && (p.own || len(pushed[v.name]) >= 3) {
						p.blame(2, short(p.kind)+"だけ、ほかの画面と違う動き方をした")
					}
				}
			}
			if p.score <= 1 {
				continue
			}
			at := p.a
			if at[2] <= 0 {
				at = p.b
			}
			if v.strange = true; p.score > best {
				best, v.why = p.score, p.why
				v.boxes = append([]box{at}, v.boxes...)
			} else {
				v.boxes = append(v.boxes, at)
			}
			for y := at[1] / 24; y <= (at[1]+at[3])/24; y++ {
				for x := at[0] / 24; x <= (at[0]+at[2])/24; x++ {
					v.paint(int(x), int(y))
				}
			}
		}
		why := ""
		v.moved = false
		switch {
		case !v.linked && v.hard > 0:
			v.tier, why = tLeak, "直した部品を使っていないのに変わった"
		case v.hard >= 4:
			v.tier, why = tOut, "直した部品の外まで変わった"
			if moves > 0 && sizes {
				why = "ほかの部品の大きさが変わった"
			} else if moves > 0 {
				why, v.moved = "押されて動いただけ（部品の中身は同じ）", !v.strange
			}
		case v.strange || v.over != "":
			v.tier = tOdd
		case v.hard+v.soft > 0:
			v.tier, why = tDust, "1画素以内のずれ"
		default:
			v.tier, why = tIn, "直した部品の中だけ"
		}
		if !v.strange {
			v.why = why
		}
		if v.over != "" {
			v.why = strings.TrimPrefix(v.why+"。"+v.over, "。")
		}
		v.boxes = tidy(append(v.boxes, v.overs...), v.spots)
	}
	return
}

// card は、似た変わり方をまとめた1枚。代表の画面だけ見れば済むようにする。
type card struct {
	Tier    tier    `json:"tier"`
	Why     string  `json:"why"`
	Rep     int     `json:"rep"`
	IDs     []int   `json:"ids"`
	Name    string  `json:"name"`
	Score   float64 `json:"score"`
	Boxes   []box   `json:"boxes"`
	mask    [10]uint64
	strange bool
}

func (v *verdict) weight() float64 {
	w := math.Log2(1 + float64(v.hard) + .2*float64(v.soft) + .3*float64(v.inner))
	if v.over != "" {
		w += 3
	}
	if v.strange {
		w += 3
	}
	if v.moved {
		w -= 4
	}
	return w
}

func alikeMask(a, b [10]uint64) float64 {
	both, any := 0, 0
	for k := range a {
		both += bits.OnesCount64(a[k] & b[k])
		any += bits.OnesCount64(a[k] | b[k])
	}
	if any == 0 {
		return 1
	}
	return float64(both) / float64(any)
}

const alikeEnough = .5 // 変わった場所が半分以上重なれば、似た変化とみなす

// sortCards は、同じ種類の画面で、変わった場所が似ているものをまとめ、大きく、めずらしい順に並べる。
func sortCards(all []*verdict, name func(int) string) (cards []*card) {
	list := slices.Clone(all)
	slices.SortStableFunc(list, func(a, b *verdict) int {
		if x, y := a.weight(), b.weight(); x != y {
			return map[bool]int{true: -1, false: 1}[x > y]
		}
		return a.i - b.i
	})
	for _, v := range list {
		if v.tier == tNone {
			continue
		}
		n := name(v.i)
		var home *card
		for _, c := range cards {
			if c.Tier == v.tier && (v.tier == tIn || v.tier == tDust || c.Name == n && c.strange == v.strange && alikeMask(c.mask, v.mask) >= alikeEnough) {
				home = c
				break
			}
		}
		if home == nil {
			home = &card{Tier: v.tier, Why: v.why, Rep: v.i, Name: n, Score: v.weight(), Boxes: v.boxes, mask: v.mask, strange: v.strange}
			cards = append(cards, home)
		}
		home.IDs = append(home.IDs, v.i)
	}
	order := func(c *card) float64 {
		s := c.Score - 1.2*math.Log2(float64(len(c.IDs))) // 同じ変化が何枚にも出ているほど、意図した変化のことが多い
		if !c.Tier.alarm() {
			s -= map[tier]float64{tDust: 100, tIn: 200}[c.Tier]
		}
		return s
	}
	slices.SortStableFunc(cards, func(a, b *card) int {
		if x, y := order(a), order(b); x != y {
			return map[bool]int{true: -1, false: 1}[x > y]
		}
		return a.Rep - b.Rep
	})
	return
}
