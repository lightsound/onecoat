package main

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"regexp"
	"runtime"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/egoist/mygo"
)

// trouble は、撮れなかった（または、とても遅かった）1回の記録。
type trouble struct {
	k, i, try, gen int
	name           string
	stage, what    string
	shown          bool
	shots          int           // この窓がそれまでに撮った枚数
	age            time.Duration // 窓を作ってから
	from           time.Time
	waited         time.Duration
	with           int // 同時に答えを待っていた数（自分を含む）
	fine           bool
	pid, gpu       int
	// 待っているあいだに調べたこと
	probed  bool
	mainMS  float64 // アプリ本体が返事をするまで。負なら2秒待っても返事なし
	webCPU  float64 // 画面のプロセスが使ったCPU（%）。負なら読めず
	gpuCPU  float64
	gpuNow  int
	see     string
	beatAgo time.Duration // 窓の中からの最後の知らせ
	mainGap int
	sideGap int
	late    time.Duration // 締め切ったあとに答えが来たなら、その時間
	lateErr error
}

func (st *studio) note(t *trouble) {
	st.mu.Lock()
	st.notes = append(st.notes, t)
	n := len(st.notes)
	st.mu.Unlock()
	if os.Getenv("CHECK_AUTO") != "" {
		fmt.Println("記録:", t.line(st.born))
	}
	if n == 1 {
		st.wait.Add(1)
		go func() { defer st.wait.Add(-1); st.readLog(t) }()
	}
}

// look は、窓の中からの知らせを書き写す。
func (st *studio) look(t *trouble) {
	st.mu.Lock()
	defer st.mu.Unlock()
	c := &st.crew[t.k]
	if c.gen != t.gen || c.beatAt.IsZero() {
		return
	}
	t.see, t.beatAgo, t.mainGap, t.sideGap = c.beat.See, time.Since(c.beatAt), c.beat.Main, c.beat.Side
}

// probe は、答えが遅いときに、どこが止まっているかを外から調べる。
// 画面のプロセスのCPUが0なら眠らされている、描画係のCPUが0なら描画係が動いていない、と見分ける手がかりになる。
func (st *studio) probe(t *trouble) {
	t0, w0, g0 := time.Now(), cpuMS(t.pid), cpuMS(t.gpu)
	ms, now := -1.0, 0
	if within(2*time.Second, func() { mygo.RunOnMain(func() {}) }) {
		ms = float64(time.Since(t0).Microseconds()) / 1000
	}
	time.Sleep(max(0, time.Second-time.Since(t0)))
	use := func(pid int, from float64) float64 {
		to := cpuMS(pid)
		if from < 0 || to < 0 {
			return -1
		}
		return (to - from) / float64(time.Since(t0).Milliseconds()) * 100
	}
	w, g := use(t.pid, w0), use(t.gpu, g0)
	st.mu.Lock()
	win := st.crew[t.k].win
	st.mu.Unlock()
	if win != nil {
		got := make(chan int, 1)
		if within(2*time.Second, func() { got <- win.Page().GPUProcessID() }) {
			now = <-got
		}
	}
	st.look(t)
	st.mu.Lock()
	t.mainMS, t.webCPU, t.gpuCPU, t.gpuNow, t.probed = ms, w, g, now, true
	st.mu.Unlock()
}

func (t *trouble) line(born time.Time) string {
	form := map[bool]string{true: "表示した窓", false: "隠した窓"}[t.shown]
	s := fmt.Sprintf("開いて%.0f秒後、撮影係%d（%d代目、%s、作って%.1f秒、それまでに%d枚）が%d枚目 %s の%d回目で「%s」。%sの段階で%.1f秒待った", t.from.Sub(born).Seconds(), t.k+1, t.gen, form, t.age.Seconds(), t.shots, t.i+1, t.name, t.try+1, t.what, t.stage, t.waited.Seconds())
	if t.with > 0 {
		s += fmt.Sprintf("、同時に待っていた撮影%d", t.with)
	}
	if t.see != "" {
		s += fmt.Sprintf("、見え方 %s、窓の中からの最後の知らせ %.1f秒前、窓の中の最長停止 画面側%dms・裏側%dms", t.see, t.beatAgo.Seconds(), t.mainGap, t.sideGap)
	}
	if t.probed {
		pc := func(v float64) string {
			if v < 0 {
				return "読めず"
			}
			return fmt.Sprintf("%.1f%%", v)
		}
		swapped := "不明"
		if t.gpu > 0 && t.gpuNow > 0 {
			swapped = map[bool]string{true: "なし", false: "あり"}[t.gpu == t.gpuNow]
		}
		m := fmt.Sprintf("%.0fms", t.mainMS)
		if t.mainMS < 0 {
			m = "2秒待っても返らず"
		}
		s += fmt.Sprintf("、アプリ本体の返事 %s、CPU 画面のプロセス%s・描画係%s、描画係の入れ替わり %s", m, pc(t.webCPU), pc(t.gpuCPU), swapped)
	}
	if t.late > 0 {
		s += fmt.Sprintf("、締め切ったあと%.1f秒で答えが来た", t.late.Seconds())
		if t.lateErr != nil {
			s += "（" + t.lateErr.Error() + "）"
		}
	} else if t.stage == "撮影" && !t.fine && t.waited >= snapLimit {
		s += "、そのあとも答えは来ていない"
	}
	return s
}

// story は、結果の文章に入れる撮影の記録。
func (st *studio) story() string {
	st.mu.Lock()
	defer st.mu.Unlock()
	var b strings.Builder
	w := slices.Sorted(slices.Values(st.waits))
	if len(w) > 0 {
		fmt.Fprintf(&b, "- 撮れた%d回の待ち時間: 中央%.0fms、遅いほう1%% %.0fms、最長%.0fms\n", len(w), w[len(w)/2], w[len(w)*99/100], w[len(w)-1])
	}
	if len(st.notes) == 0 {
		b.WriteString("- 止まった撮影: なし\n")
		return b.String()
	}
	count := map[string]int{}
	var keys []string
	for _, t := range st.notes {
		k := map[bool]string{true: "表示した窓", false: "隠した窓"}[t.shown] + "・" + t.stage + "・" + t.what
		if count[k] == 0 {
			keys = append(keys, k)
		}
		count[k]++
	}
	fmt.Fprintf(&b, "- 止まった、または遅かった撮影: %d回（", len(st.notes))
	for i, k := range keys {
		if i > 0 {
			b.WriteString("、")
		}
		fmt.Fprintf(&b, "%s %d回", k, count[k])
	}
	b.WriteString("）\n")
	told := map[bool]int{} // 表示した窓と隠した窓を、6回ずつまで
	for _, t := range st.notes {
		if told[t.shown]++; told[t.shown] <= 6 {
			b.WriteString("- " + t.line(st.born) + "\n")
		}
	}
	if n := max(0, told[true]-6) + max(0, told[false]-6); n > 0 {
		fmt.Fprintf(&b, "- ほか%d回は省略\n", n)
	}
	for _, l := range st.log {
		b.WriteString("- WebKitの記録: " + l + "\n")
	}
	return b.String()
}

var logWords = regexp.MustCompile(`(?i)unresponsive|timed? ?out|suspend|exited|crash|terminat|failed`)
var logTrim = regexp.MustCompile(`0x[0-9a-f]+|\s+`)

// readLog は、最初に止まったときだけ、macOSの記録から、このアプリの3つのプロセスについてWebKitが書いた行を拾う。
func (st *studio) readLog(t *trouble) {
	if runtime.GOOS != "darwin" {
		return
	}
	time.Sleep(12 * time.Second)
	ids := []string{fmt.Sprintf("processID == %d", os.Getpid())}
	for _, p := range []int{t.pid, t.gpu} {
		if p > 1 {
			ids = append(ids, "processID == "+strconv.Itoa(p))
		}
	}
	ctx, cancel := context.WithTimeout(context.Background(), 45*time.Second)
	defer cancel()
	out, err := exec.CommandContext(ctx, "/usr/bin/log", "show", "--last", "60s", "--style", "compact", "--predicate", `subsystem == "com.apple.WebKit" AND (`+strings.Join(ids, " OR ")+")").Output()
	var got []string
	for _, l := range strings.Split(string(out), "\n") {
		if logWords.MatchString(l) && strings.Contains(l, "WebKit") {
			got = append(got, clip(logTrim.ReplaceAllString(l, " "), 220))
		}
	}
	if len(got) > 8 { // 止まった前後が大事なので、最後の8行
		got = got[len(got)-8:]
	}
	if len(got) == 0 {
		got = []string{"手がかりになる行は見つからず"}
		if err != nil {
			got = []string{"読めず（" + err.Error() + "）"}
		}
	}
	st.mu.Lock()
	st.log = got
	st.mu.Unlock()
}

func clip(s string, n int) string {
	r := []rune(s)
	if len(r) > n {
		return string(r[:n]) + "…"
	}
	return s
}

// ---- Linuxでの試験用に、わざと止める ----

// CHECK_HANG="snap:35,render:80,snap:100!" のように書く。「!」を付けた画面は、何度やっても止まる。
var hung sync.Map

func hang(stage string, i int) bool {
	for _, p := range strings.Split(os.Getenv("CHECK_HANG"), ",") {
		n, always := strings.CutSuffix(p, "!")
		if n == stage+":all" || n == fmt.Sprintf("%s:%d", stage, i+1) && always {
			return true
		}
		if n == fmt.Sprintf("%s:%d", stage, i+1) {
			if _, seen := hung.LoadOrStore(n, true); !seen { // 1回だけ
				return true
			}
		}
	}
	return false
}

func init() {
	if v, _ := strconv.ParseFloat(os.Getenv("CHECK_LIMIT"), 64); v > 0 {
		for _, d := range []*time.Duration{&turnLimit, &renderLimit, &snapLimit, &lateLimit} {
			*d = time.Duration(float64(*d) * v)
		}
	}
	if v, _ := strconv.Atoi(os.Getenv("CHECK_STUCK")); v > 0 {
		stuckLimit = time.Duration(v) * time.Second
	}
}
