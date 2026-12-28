package carry

import (
	"bufio"
	json "encoding/json/v2"
	"errors"
	"io"
	"sync"
	"testing"
	"testing/synctest"
	"time"
)

// 本体の代役。mode で、どう壊れるかを決める
type stand struct {
	mode   string // "good" 元気 / "quiet" 聞くが答えない / "frozen" 聞きもしない / "ends" 起きてすぐ終わる
	mu     sync.Mutex
	stops  []string
	killed bool
	in     *io.PipeReader
	out    *io.PipeWriter
}

func (s *stand) say(m ToShell) {
	b, _ := json.Marshal(m)
	_, _ = s.out.Write(append(b, '\n'))
}

func (s *stand) run() {
	s.say(NewToShellReady())
	if s.mode == "ends" {
		_ = s.out.Close()
		return
	}
	if s.mode == "frozen" {
		return
	}
	for lines := bufio.NewScanner(s.in); lines.Scan(); {
		var m struct {
			T    string `json:"t"`
			N    int    `json:"n,omitzero"`
			Run  string `json:"run,omitzero"`
			Page int    `json:"page,omitzero"`
			Body string `json:"body,omitzero"`
		}
		if err := json.Unmarshal(lines.Bytes(), &m); err != nil || s.mode == "quiet" {
			continue
		}
		switch m.T {
		case "ping":
			s.say(NewToShellPong(m.N))
		case "stop":
			s.mu.Lock()
			s.stops = append(s.stops, m.Run)
			s.mu.Unlock()
			s.say(NewToShellStopped(m.Run, "asked"))
		case "page":
			s.say(NewToShellPage(m.Page, m.Body))
		}
	}
}

func (s *stand) kill() {
	s.mu.Lock()
	s.killed = true
	s.mu.Unlock()
	_ = s.in.Close()
	_ = s.out.Close()
}

func (s *stand) seen() (bool, []string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.killed, append([]string(nil), s.stops...)
}

// line は、起こすたびに、決めた順の代役を出す。尽きたら「起こせない」を返す（見張りは、そこで終わる）
type line struct {
	mu    sync.Mutex
	modes []string
	made  []*stand
}

func (l *line) start() (Proc, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if len(l.made) == len(l.modes) {
		return Proc{}, errors.New("代役が尽きた")
	}
	inR, inW := io.Pipe()
	outR, outW := io.Pipe()
	s := &stand{mode: l.modes[len(l.made)], in: inR, out: outW}
	l.made = append(l.made, s)
	go s.run()
	return Proc{In: inW, Out: outR, Kill: s.kill}, nil
}

func (l *line) at(i int) *stand {
	l.mu.Lock()
	defer l.mu.Unlock()
	if i >= len(l.made) {
		return nil
	}
	return l.made[i]
}

// kept は、代役を順に起こす見張りを作り、試しが終わったら最後の代役を落として見張りを終わらせる
func kept(t *testing.T, modes ...string) (*Core, *line) {
	l := &line{modes: modes}
	c, err := Keep(l.start, Usual)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		for i := range modes {
			if s := l.at(i); s != nil {
				s.kill()
			}
		}
		time.Sleep(Usual.Within)
	})
	return c, l
}

func TestHealthyCoreIsLeftAlone(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		c, _ := kept(t, "good")
		time.Sleep(10 * time.Second)
		if n := c.Kills(); n != 0 {
			t.Fatalf("元気な本体を%d回落とした", n)
		}
	})
}

// 固まった本体（聞くが答えない、聞きもしない）は10秒ほどで、終わった本体はすぐに、落として起こし直す。画面は、そのまま次の本体と話せる
func TestBrokenCoreIsStartedAgain(t *testing.T) {
	for _, mode := range []string{"quiet", "frozen", "ends"} {
		t.Run(mode, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				c, l := kept(t, mode, "good")
				page := &got{}
				gone := make(chan struct{})
				defer close(gone)
				go func() { _ = c.Open(gone, page) }()
				time.Sleep(Usual.Deaf + 2*Usual.Every)
				synctest.Wait()
				if killed, _ := l.at(0).seen(); !killed || c.Kills() != 1 {
					t.Fatalf("10秒たっても落としていない（落とした回数 %d）", c.Kills())
				}
				if err := c.Up(1, "hello"); err != nil {
					t.Fatal(err)
				}
				time.Sleep(5 * time.Second)
				if got := page.all(); len(got) != 2 || got[1] != "hello" {
					t.Fatalf("起こし直した本体の言葉が、画面に届かない: %v", got)
				}
				if n := c.Kills(); n != 1 {
					t.Fatalf("起こし直した元気な本体まで落とした（%d回）", n)
				}
			})
		})
	}
}

// 元気な本体は、「止めて」にすぐ答えるので、落とさない
func TestStopOnAHealthyCoreDoesNotKillIt(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		c, l := kept(t, "good")
		synctest.Wait()
		if err := c.Stop("run-1"); err != nil {
			t.Fatal(err)
		}
		time.Sleep(5 * time.Second)
		if _, stops := l.at(0).seen(); c.Kills() != 0 || len(stops) != 1 {
			t.Fatalf("元気な本体を落とした（%d回）、または「止めて」が届いていない: %v", c.Kills(), stops)
		}
	})
}

// 「止めて」に0.3秒返事が無ければ、本体を落とし、起きた本体にもう一度言う（15番）。返事が来たら、もう言わない
func TestStopIsSaidAgainAfterRestart(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		c, l := kept(t, "quiet", "good")
		synctest.Wait()
		if err := c.Stop("run-1"); err != nil {
			t.Fatal(err)
		}
		// 0.3秒は待つ。その間は落とさない
		time.Sleep(Usual.Stop - 10*time.Millisecond)
		if n := c.Kills(); n != 0 {
			t.Fatalf("0.3秒たつ前に落とした（%d回）", n)
		}
		time.Sleep(20 * time.Millisecond)
		synctest.Wait()
		if n := c.Kills(); n != 1 {
			t.Fatalf("「止めて」に0.3秒答えないのに、落としていない（%d回）", n)
		}
		time.Sleep(time.Second)
		if _, stops := l.at(1).seen(); len(stops) != 1 || stops[0] != "run-1" {
			t.Fatalf("起きた本体に「止めて」を言い直していない: %v", stops)
		}
		c.mu.Lock()
		left := len(c.stops)
		c.mu.Unlock()
		if left != 0 {
			t.Fatalf("返事が来たのに、まだ%d件覚えている", left)
		}
	})
}

// 起こしてもすぐ終わる本体を、回し続けない
func TestGivesUpOnACoreThatKeepsDying(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		modes := make([]string, 20)
		for i := range modes {
			modes[i] = "ends"
		}
		c, l := kept(t, modes...)
		time.Sleep(Usual.Within)
		if l.at(Usual.Tries) == nil || l.at(Usual.Tries+1) != nil {
			t.Fatalf("起こすのは%d回までのはずが、落とした回数は%d", Usual.Tries+1, c.Kills())
		}
		if err := c.Up(1, "x"); !errors.Is(err, errNoCore) {
			t.Fatalf("本体がいないのに、渡せたことになった: %v", err)
		}
	})
}
