//go:build !darwin

package main

import "errors"

// Mac以外では、どちらも使えない（Onecoatが動くのはMac。Linuxは開発中の確かめ用）。

func siteIsolation(uintptr) string { return "unsupported" }

func capturePixels(_ uintptr, _ int, done func(pix []byte, w, h int, err error)) {
	done(nil, 0, 0, errors.New("この環境では、画素のまま撮れない"))
}
