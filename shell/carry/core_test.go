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

// 固まった画面: Send が、放すまで返らない
type stuck struct {
	got
	free chan struct{}
}

func (s *stuck) Send(l string) error {
	if len(s.all()) > 0 { // 最初の1通（画面の番号）だけは受け取る
		<-s.free
	}
	return s.got.Send(l)
}

func TestStuckPageDoesNotHoldOthers(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		inR, inW := io.Pipe()
		outR, outW := io.Pipe()
		go fakeCore(t, inR, outW)
		c := New(inW, outR)
		gone := make(chan struct{})
		bad := &stuck{free: make(chan struct{})}
		good := &got{}
		go func() { _ = c.Open(gone, bad) }()
		synctest.Wait()
		go func() { _ = c.Open(gone, good) }()
		synctest.Wait()
		badID, _ := strconv.Atoi(bad.all()[0])
		goodID, _ := strconv.Atoi(good.all()[0])
		// 固まった画面へ、箱に入りきらない数を送る
		const many = waiting * 3
		for k := range many {
			if err := c.Up(badID, strconv.Itoa(k)); err != nil {
				t.Fatal(err)
			}
		}
		// そのあとでも、ほかの画面には届く
		if err := c.Up(goodID, "hello"); err != nil {
			t.Fatal(err)
		}
		synctest.Wait()
		if l := good.all(); len(l) != 2 || l[1] != "hello" {
			t.Fatalf("固まった画面のせいで、ほかの画面に届かない: %v", l)
		}
		// 固まりが解けたら、ためた分だけが順に届く。あふれた分は捨てられている
		close(bad.free)
		synctest.Wait()
		l := bad.all()[1:]
		if len(l) == 0 || len(l) > waiting+1 {
			t.Fatalf("ためるのは%d通までのはずが、%d通届いた", waiting, len(l))
		}
		for i := 1; i < len(l); i++ {
			a, _ := strconv.Atoi(l[i-1])
			b, _ := strconv.Atoi(l[i])
			if b <= a {
				t.Fatalf("順番が入れ替わった: %s のあとに %s", l[i-1], l[i])
			}
		}
		close(gone)
		synctest.Wait()
		_ = inW.Close()
		_ = outW.Close()
	})
}
