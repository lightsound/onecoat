// Package carry は本体を動かし、画面との間で言葉を運ぶ。中身は読まない。窓のことも知らない。
package carry

import (
	"bufio"
	json "encoding/json/v2"
	"errors"
	"io"
	"log"
	"strconv"
	"sync"
)

var errNoCore = errors.New("本体を起こし直している")

// Page は、画面1つへの送り口。
type Page interface{ Send(line string) error }

// Core は本体とのつなぎ。
type Core struct {
	write sync.Mutex // in に1行ずつ書くため。mu と同時に持たない（持つと、本体が書き終わるのを待つ間に両方が止まる）
	in    io.Writer  // 今の本体の入り口。起こし直すと替わる（write を持って読み書きする）
	mu    sync.Mutex // pages、next、stops、kills
	pages map[int]*box
	next  int
	stops map[string]bool // 「止めて」と言って、まだ「止めた」と返っていない仕事
	kills int
	kill  func() // 今の本体を落とす（Keep で起こしたときだけ）
	pace  Pace
	ready chan struct{}
	once  sync.Once
}

func empty() *Core {
	return &Core{pages: map[int]*box{}, stops: map[string]bool{}, ready: make(chan struct{})}
}

// New は、本体の入り口 in と出口 out をつなぐ。見張らない（起こし直すのは Keep）。
func New(in io.Writer, out io.Reader) *Core {
	c := empty()
	c.in = in
	go c.listen(out, c.hear)
	return c
}

func (c *Core) listen(out io.Reader, hear func(ToShell)) {
	lines := bufio.NewReader(out)
	for {
		line, err := lines.ReadBytes('\n')
		if err != nil {
			return
		}
		m, err := readToShell(line)
		if err != nil {
			log.Print("本体の言葉が読めない: ", err)
			continue
		}
		hear(m)
	}
}

// waiting は、画面1つにためておく伝言の数。これを超えたら捨てる。
const waiting = 64

// box は、画面1つへの伝言をためる箱。画面が固まっていても、本体の言葉を読む所は待たない（15番）。
type box struct {
	lines chan string
}

// put は、箱に入れる。いっぱいなら捨てる（画面は、抜けに気づいて取り直す）。入ったら true。
func (b *box) put(line string) bool {
	select {
	case b.lines <- line:
		return true
	default:
		return false
	}
}

// deliver は、箱の伝言を順に画面へ送る。gone が閉じたら終わる。
func (b *box) deliver(gone <-chan struct{}, p Page) {
	for {
		select {
		case <-gone:
			return
		case line := <-b.lines:
			_ = p.Send(line) // 画面が消えていたら捨ててよい。開いたときに取り直す
		}
	}
}

func (c *Core) page(id int) *box {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.pages[id]
}

func (c *Core) hear(m ToShell) {
	switch m := m.(type) {
	case ToShellReady:
		c.once.Do(func() { close(c.ready) })
	case ToShellPage:
		if b := c.page(m.Page); b != nil && !b.put(m.Body) {
			log.Printf("画面%dへの伝言がたまりすぎたので、1通捨てた", m.Page)
		}
	case ToShellStopped:
		c.mu.Lock()
		delete(c.stops, m.Run)
		c.mu.Unlock()
	case ToShellPong, ToShellShoot:
	}
}

func (c *Core) send(m ToCore) error {
	b, err := json.Marshal(m)
	if err != nil {
		return err
	}
	c.write.Lock()
	defer c.write.Unlock()
	if c.in == nil {
		return errNoCore
	}
	_, err = c.in.Write(append(b, '\n'))
	return err
}

func (c *Core) add(b *box) int {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.next++
	c.pages[c.next] = b
	return c.next
}

func (c *Core) drop(id int) {
	c.mu.Lock()
	defer c.mu.Unlock()
	delete(c.pages, id)
}

// Open は画面をつなぎ、gone が閉じるまで待つ。最初の1通は、その画面の番号。
func (c *Core) Open(gone <-chan struct{}, p Page) error {
	<-c.ready
	b := &box{lines: make(chan string, waiting)}
	id := c.add(b)
	defer c.drop(id)
	if err := p.Send(strconv.Itoa(id)); err != nil {
		return err
	}
	b.deliver(gone, p)
	return nil
}

// Stop は、動いている仕事を1つ止めるよう本体に言う（止めるボタンの窓から。画面の言葉の道を通らない）。
// 本体が固まっていて届かなくても、覚えておいて、起こし直した本体にもう一度言う（15番）。
func (c *Core) Stop(run string) error {
	c.mu.Lock()
	c.stops[run] = true
	c.mu.Unlock()
	go c.impatient(run)
	// 固まった本体は、言葉を受け取らないことがある。待たずに返す（届かなくても、起こし直した本体に言い直す）
	go func() {
		if err := c.send(NewToCoreStop(run)); err != nil {
			log.Print("「止めて」を渡せない（起こし直した本体に言い直す）: ", err)
		}
	}()
	return nil
}

// Up は画面の言葉を本体へ運ぶ。
func (c *Core) Up(page int, body string) error { return c.send(NewToCorePage(page, body)) }
