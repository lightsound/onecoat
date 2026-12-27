package main

import (
	"fmt"
	"math"
	"slices"
	"strings"
	"time"

	"github.com/egoist/mygo"
)

func mid(a []float64) float64 {
	if len(a) == 0 {
		return 0
	}
	b := slices.Sorted(slices.Values(a))
	return b[len(b)/2]
}

func secs(d time.Duration) string { return fmt.Sprintf("%.2f秒", d.Seconds()) }

type pair struct{ goN, bloodN float64 }

func (p pair) line() string {
	return fmt.Sprintf("Go %.0f枚/秒、Blood %.0f枚/秒（BloodはGoの%.2f倍）", p.goN, p.bloodN, p.bloodN/math.Max(p.goN, .001))
}

// report は、測り終わった所までの結果。途中で止まっても、ここまでの分は必ず見られる。
type report struct {
	c    *check
	b    strings.Builder
	head string
	over bool
}

func (r *report) p(f string, a ...any) { fmt.Fprintf(&r.b, f+"\n", a...) }

func (r *report) text(head string) string {
	return "【変化チェックの確認 v6】" + head + "\n環境: " + r.c.machine + "\n" + strings.TrimSpace(r.b.String())
}

// save は、ここまでの結果を画面に出せるようにする。
func (r *report) save() {
	r.c.mu.Lock()
	defer r.c.mu.Unlock()
	if !r.over {
		r.c.text = r.text("途中までの結果")
		r.c.state["part"] = r.c.text
	}
}

func (r *report) finish(head string) {
	r.c.mu.Lock()
	if r.over {
		r.c.mu.Unlock()
		return
	}
	r.over = true
	t := r.text(head)
	r.c.text = t
	r.c.mu.Unlock()
	r.c.set("phase", "done", "verdict", head, "text", t, "progress", 1.0)
	fmt.Println(t)
}

var stuckLimit = 6 * time.Minute

func isolationState() string {
	if !isolate() {
		return "なし"
	}
	switch mygo.SiteIsolationReport() {
	case "on":
		return "オン"
	case "absent":
		return "このmacOSにはない"
	}
	return "オンにできず"
}
