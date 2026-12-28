//go:build selftest

package main

// 確かめ用のコード（selftest.go、trial.go）への入口。確かめのときだけ組み込む（go build -tags selftest）。
// 配るアプリは印なしで組み立てるので、この入口も、確かめ用のコードも入らない（checks_off.go）。

import (
	"fmt"
	"os"
	"runtime"

	"github.com/egoist/mygo"
)

// tryArgs は、Macで1回動かす小さな試し（shell/trial.go）の命令なら動かして true を返す。
func tryArgs(args []string) bool {
	if len(args) > 1 && args[1] == "--try" {
		os.Exit(trialAll())
	}
	if len(args) > 2 && args[1] == "--try-one" {
		trialOne(args[2])
		return true
	}
	return false
}

// startSelftest は、SELFTEST があれば、本物の窓の通しの確かめを始める。最初の移動の前に呼ぶ。
func startSelftest(w, stop, check *mygo.Window, isolation string) {
	if os.Getenv("SELFTEST") == "" {
		return
	}
	// Macで入らなくなったら、自動の確かめを落とす（気づかないまま、1枚が固まると全部固まる形に戻らないように）
	if runtime.GOOS == "darwin" && isolation != "on" {
		fmt.Println("通しでだめ: サイト分離が入らない（" + isolation + "）")
		os.Exit(1)
	}
	// 読み込みが終わった知らせを、最初の移動の前から聞いておく
	loaded := make(chan struct{}, 16)
	w.Page().OnDidFinishLoad(func() { loaded <- struct{}{} })
	go selftest(w, loaded, stop, check)
}
