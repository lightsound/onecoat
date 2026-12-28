package carry

import (
	"io"
	"log"
	"time"
)

// Proc は、起こした本体1つ。Kill は落とす（何度呼んでもよい）。
type Proc struct {
	In   io.Writer
	Out  io.Reader
	Kill func()
}

// Pace は、見張りの間隔。
type Pace struct {
	Every  time.Duration // 「生きているか」を聞く間隔
	Deaf   time.Duration // これだけ答えなければ、固まったとみて、落として起こし直す
	Stop   time.Duration // 「止めて」に、これだけ返事が無ければ、落として起こし直す（15番の0.3秒）
	Boot   time.Duration // 起きて「用意できた」と言うまでに、待つ長さ
	Tries  int           // Within の間に、これだけ続けて起こし直したら、あきらめる（起きてすぐ落ちる本体を、回し続けない）
	Within time.Duration
}

// Usual は、ふだんの間隔。手本（reference/messaging/shell/box-and-stop.go.txt）と同じ形:
// 「止めて」は0.3秒で落とす（止めたい人を待たせない。落とすのは、止めるのと同じ結果になる）。
// 何も頼まれていないときの見張りは、ゆるく10秒（重いだけの元気な本体を落とすと、途中の頼みが勝手に戻る）。
var Usual = Pace{Every: 500 * time.Millisecond, Deaf: 10 * time.Second, Stop: 300 * time.Millisecond, Boot: 30 * time.Second, Tries: 5, Within: time.Minute}

// Keep は本体を起こして、見張る。「止めて」に0.3秒答えない、ずっと答えない、終わっていた、なら、落として起こし直す（15番）。
// 起こし直した本体は、自分で途中の仕事を片づける。画面は、1秒ごとに「どこまで知っているか」を言い直すので、そのまま続く。
func Keep(start func() (Proc, error), pace Pace) (*Core, error) {
	p, err := start()
	if err != nil {
		return nil, err
	}
	c := empty()
	c.pace = pace
	go c.keep(p, start, pace)
	return c, nil
}

// Kills は、落として起こし直した回数。
func (c *Core) Kills() int {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.kills
}

func (c *Core) keep(p Proc, start func() (Proc, error), pace Pace) {
	var recent []time.Time
	for {
		why := c.watch(p, pace)
		p.Kill()
		c.swap(nil)
		c.mu.Lock()
		c.kills++
		n := c.kills
		c.mu.Unlock()
		log.Printf("本体を起こし直す（%d回目）: %s", n, why)
		recent = within(append(recent, time.Now()), pace.Within)
		if len(recent) > pace.Tries {
			log.Printf("本体が、起こしてもすぐ止まる。起こし直すのをやめた（%sの間に%d回）", pace.Within, len(recent))
			return
		}
		next, err := start()
		if err != nil {
			log.Print("本体を起こせない: ", err)
			return
		}
		p = next
	}
}

// within は、今から d より前の時刻を捨てる。
func within(at []time.Time, d time.Duration) []time.Time {
	for len(at) > 0 && time.Since(at[0]) > d {
		at = at[1:]
	}
	return at
}

func (c *Core) swap(in io.Writer) {
	c.write.Lock()
	defer c.write.Unlock()
	c.in = in
}

// ear は、本体1つの言葉を聞く所。
type ear struct {
	c    *Core
	up   chan struct{}
	pong chan int
	said bool
}

func (e *ear) hear(m ToShell) {
	switch m := m.(type) {
	case ToShellReady:
		if !e.said {
			e.said = true
			close(e.up)
		}
	case ToShellPong:
		select {
		case e.pong <- m.N:
		default: // 見張りが読んでいない。古い答えは捨ててよい
		}
	case ToShellStopped, ToShellPage, ToShellShoot:
	}
	e.c.hear(m)
}

// watch は、本体1つを見張る。見張りをやめた理由を返す（そのあと呼び手が落とす）。
func (c *Core) watch(p Proc, pace Pace) string {
	e := &ear{c: c, up: make(chan struct{}), pong: make(chan int, 16)}
	end := make(chan struct{})
	go func() {
		c.listen(p.Out, e.hear)
		close(end)
	}()
	c.swap(p.In)
	c.mu.Lock()
	c.kill = p.Kill
	c.mu.Unlock()
	select {
	case <-e.up:
	case <-end:
		return "用意ができる前に終わった"
	case <-time.After(pace.Boot):
		return "起こしても、用意ができたと言わない"
	}
	c.again()
	for n := 1; ; n++ {
		if why := c.ask(n, e.pong, end, pace.Deaf); why != "" {
			return why
		}
		select {
		case <-end:
			return "終わっていた"
		case <-time.After(pace.Every):
		}
	}
}

// again は、返事の無かった「止めて」を、起きた本体にもう一度言う。
func (c *Core) again() {
	c.mu.Lock()
	var runs []string
	for run := range c.stops {
		runs = append(runs, run)
	}
	c.mu.Unlock()
	for _, run := range runs {
		if err := c.send(NewToCoreStop(run)); err != nil {
			log.Print("「止めて」を言い直せない: ", err)
		}
	}
}

// ask は「生きているか」を1回聞く。答えたら ""、だめなら理由。
func (c *Core) ask(n int, pong <-chan int, end <-chan struct{}, deaf time.Duration) string {
	sent := make(chan error, 1)
	go func() { sent <- c.send(NewToCorePing(n)) }()
	late := time.After(deaf)
	select {
	case err := <-sent:
		if err != nil {
			return "言葉を渡せない: " + err.Error()
		}
	case <-end:
		return "終わっていた"
	case <-late:
		return "言葉を受け取らない"
	}
	for {
		select {
		case got := <-pong:
			if got >= n {
				return ""
			}
		case <-end:
			return "終わっていた"
		case <-late:
			return "答えない"
		}
	}
}

// impatient は、「止めて」を言ったあと、返事を Stop だけ待つ。来なければ、今の本体を落とす（見張りが起こし直し、「止めて」を言い直す）。
func (c *Core) impatient(run string) {
	c.mu.Lock()
	kill := c.kill
	wait := c.pace.Stop
	c.mu.Unlock()
	if kill == nil || wait == 0 {
		return
	}
	time.Sleep(wait)
	c.mu.Lock()
	unanswered := c.stops[run]
	c.mu.Unlock()
	if unanswered {
		log.Printf("「止めて」に%s答えないので、本体を落とす", wait)
		kill()
	}
}
