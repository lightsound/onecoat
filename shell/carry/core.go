// Package carry は本体を動かし、画面との間で言葉を運ぶ。中身は読まない。窓のことも知らない。
package carry

import (
	"bufio"
	json "encoding/json/v2"
	"io"
	"log"
	"strconv"
	"sync"
)

// Page は、画面1つへの送り口。
type Page interface{ Send(line string) error }

// Core は本体とのつなぎ。
type Core struct {
	write sync.Mutex // in に1行ずつ書くため。mu と同時に持たない（持つと、本体が書き終わるのを待つ間に両方が止まる）
	in    io.Writer
	mu    sync.Mutex // pages と next
	pages map[int]Page
	next  int
	ready chan struct{}
	once  sync.Once
}

// New は、本体の入り口 in と出口 out をつなぐ。
func New(in io.Writer, out io.Reader) *Core {
	c := &Core{in: in, pages: map[int]Page{}, ready: make(chan struct{})}
	go c.listen(out)
	return c
}

func (c *Core) listen(out io.Reader) {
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
		c.hear(m)
	}
}

func (c *Core) page(id int) Page {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.pages[id]
}

func (c *Core) hear(m ToShell) {
	switch m := m.(type) {
	case ToShellReady:
		c.once.Do(func() { close(c.ready) })
	case ToShellPage:
		if p := c.page(m.Page); p != nil {
			_ = p.Send(m.Body) // 画面が消えていたら捨ててよい。開いたときに取り直す
		}
	case ToShellPong, ToShellStopped, ToShellShoot:
	}
}

func (c *Core) send(m ToCore) error {
	b, err := json.Marshal(m)
	if err != nil {
		return err
	}
	c.write.Lock()
	defer c.write.Unlock()
	_, err = c.in.Write(append(b, '\n'))
	return err
}

func (c *Core) add(p Page) int {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.next++
	c.pages[c.next] = p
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
	id := c.add(p)
	defer c.drop(id)
	if err := p.Send(strconv.Itoa(id)); err != nil {
		return err
	}
	<-gone
	return nil
}

// Stop は、動いている仕事を1つ止めるよう本体に言う（止めるボタンの窓から。画面の言葉の道を通らない）。
func (c *Core) Stop(run string) error { return c.send(NewToCoreStop(run)) }

// Up は画面の言葉を本体へ運ぶ。
func (c *Core) Up(page int, body string) error { return c.send(NewToCorePage(page, body)) }
