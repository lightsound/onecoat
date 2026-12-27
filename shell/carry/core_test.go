package carry

import (
	"bufio"
	json "encoding/json/v2"
	"io"
	"strconv"
	"sync"
	"testing"
	"testing/synctest"
)

type got struct {
	mu    sync.Mutex
	lines []string
}

func (g *got) Send(l string) error {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.lines = append(g.lines, l)
	return nil
}

func (g *got) all() []string {
	g.mu.Lock()
	defer g.mu.Unlock()
	return append([]string(nil), g.lines...)
}

// 本体の代役: 画面から来た言葉を、同じ画面へそのまま返す
func fakeCore(t *testing.T, in io.Reader, out io.Writer) {
	say := func(m ToShell) {
		b, err := json.Marshal(m)
		if err != nil {
			t.Error(err)
		}
		_, _ = out.Write(append(b, '\n'))
	}
	say(NewToShellReady())
	for s := bufio.NewScanner(in); s.Scan(); {
		var m ToCorePage
		if err := json.Unmarshal(s.Bytes(), &m); err != nil {
			t.Error(err)
		}
		say(NewToShellPage(m.Page, m.Body))
	}
}

func TestManyPagesGetTheirOwnWords(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		inR, inW := io.Pipe()
		outR, outW := io.Pipe()
		go fakeCore(t, inR, outW)
		c := New(inW, outR)
		gone := make(chan struct{})
		pages := make([]*got, 20)
		for i := range pages {
			pages[i] = &got{}
			go func() { _ = c.Open(gone, pages[i]) }()
		}
		synctest.Wait()
		for _, p := range pages {
			id, _ := strconv.Atoi(p.all()[0])
			for k := range 10 {
				go func() { _ = c.Up(id, strconv.Itoa(id*100+k)) }()
			}
		}
		synctest.Wait()
		for _, p := range pages {
			l := p.all()
			id, _ := strconv.Atoi(l[0])
			if len(l) != 11 {
				t.Fatalf("画面%d: 11通のはずが%d通", id, len(l))
			}
			for _, w := range l[1:] {
				if n, _ := strconv.Atoi(w); n/100 != id {
					t.Fatalf("画面%dに、よその言葉 %s", id, w)
				}
			}
		}
		close(gone)
		synctest.Wait()
		if n := len(c.pages); n != 0 {
			t.Fatalf("閉じた画面が%d枚残っている", n)
		}
		_ = inW.Close()
		_ = outW.Close()
	})
}
