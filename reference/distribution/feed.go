package main

import (
	"context"
	"io"
	"os"
	"path"
	"path/filepath"
	"runtime"

	"github.com/egoist/mygo"
)

// 確認用: 更新の置き場所を、手元のフォルダー（DT_FEED）に差し替える。署名の検査は本物と同じ。
type folder string

func (f folder) Manifest(ctx context.Context, _ bool) (io.ReadCloser, error) {
	return os.Open(filepath.Join(string(f), "update-"+runtime.GOOS+"-"+runtime.GOARCH+".json"))
}
func (f folder) Open(ctx context.Context, url string) (io.ReadCloser, error) {
	return os.Open(filepath.Join(string(f), path.Base(url)))
}
func init() {
	if d := os.Getenv("DT_FEED"); d != "" { mygo.Updater.SetSource(folder(d)) }
}
