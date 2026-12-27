package main

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/egoist/mygo"
	"onecoat/shell/carry"
)

// Core は、画面が呼べる命令。運ぶのは carry、ここは窓の側だけ。
type Core struct {
	carry  *carry.Core
	mirror *mirrorHost
}

// Open は画面をつなぐ。最初の1通は、その画面の番号。
func (c *Core) Open(ctx context.Context, lines *mygo.Channel[string]) error {
	return c.carry.Open(ctx.Done(), lines)
}

// Up は画面の言葉を本体へ運ぶ。
func (c *Core) Up(page int, body string) error { return c.carry.Up(page, body) }

// Stop は、動いている仕事を1つ止める。止めるボタンの窓（別の画面枠）が呼ぶ（2番、15番）。
func (c *Core) Stop(run string) error { return c.carry.Stop(run) }

// Mirror は、映すアプリの住所の材料を返す。起きるまで待つ。
func (c *Core) Mirror(ctx context.Context) (Mirror, error) { return c.mirror.wait(ctx.Done()) }

// Browse は、いつものブラウザでページを開く。
func (c *Core) Browse(url string) error {
	if !mayOpen(url) {
		return errors.New("https のページだけ開ける")
	}
	return mygo.Shell.OpenExternal(url)
}

// Note は確認用に、画面の知らせを出す。
func (c *Core) Note(what string) { fmt.Println("画面:", what) }

func mayOpen(url string) bool { return strings.HasPrefix(url, "https://") }
