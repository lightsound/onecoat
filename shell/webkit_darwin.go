//go:build darwin

package main

// MyGoが包んでいないWeb画面（WKWebView）の機能を、MyGoの中を直さずに使う所。
// 入口は MyGo が公開している Page.NativeHandle() だけ。必ずメインスレッドで呼ぶ（mygo.RunOnMain）。
// 表に出ていない機能を使うので、macOSの更新で効かなくなることがある。使えないときは、その旨を返す（落とさない）。
// GitHubが貸すMac（macOS 26.7.3）では、どちらも動いた（2026-12-27。サイト分離は docs/unverified.md の M-1）。持ち主のMacでは、まだ。

import (
	"errors"
	"sync"
	"unsafe"

	"github.com/ebitengine/purego"
	"github.com/ebitengine/purego/objc"
)

func sel(name string) objc.SEL { return objc.RegisterName(name) }

func responds(obj objc.ID, name string) bool {
	return obj != 0 && objc.Send[bool](obj, sel("respondsToSelector:"), sel(name))
}

// siteIsolation は、1枚の画面が固まってもほかを守る仕組み（WebKitの SiteIsolationEnabled）を入れる。
// 答えは "on"（入った）、"refused"（入れたが切のまま）、"absent"（この macOS には無い）、"no-view"（Web画面が無い）。
// 最初の移動（LoadURL）の前に呼ぶ。あとから入れて読み直す形は、枠が壊れる（shell/trial.go の試しで見た）。
func siteIsolation(web uintptr) string {
	view := objc.ID(web)
	if view == 0 {
		return "no-view"
	}
	prefs := view.Send(sel("configuration")).Send(sel("preferences"))
	cls := objc.ID(objc.GetClass("WKPreferences"))
	if prefs == 0 || cls == 0 {
		return "absent"
	}
	for _, c := range [...]struct{ list, get, set string }{
		{"_features", "_isEnabledForFeature:", "_setEnabled:forFeature:"},
		{"_experimentalFeatures", "_isEnabledForExperimentalFeature:", "_setEnabled:forExperimentalFeature:"},
	} {
		if !responds(cls, c.list) || !responds(prefs, c.get) || !responds(prefs, c.set) {
			continue
		}
		arr := cls.Send(sel(c.list))
		if arr == 0 {
			continue
		}
		n := objc.Send[int](arr, sel("count"))
		for i := range n {
			f := arr.Send(sel("objectAtIndex:"), i)
			if f == 0 || !responds(f, "key") {
				continue
			}
			if objc.Send[string](f.Send(sel("key")), sel("UTF8String")) != "SiteIsolationEnabled" {
				continue
			}
			prefs.Send(sel(c.set), true, f)
			if objc.Send[bool](prefs, sel(c.get), f) {
				return "on"
			}
			return "refused"
		}
	}
	return "absent"
}

type cgRect struct{ X, Y, W, H float64 }

var cg struct {
	once     sync.Once
	err      error
	width    func(img uintptr) uintptr
	height   func(img uintptr) uintptr
	space    func(name uintptr) uintptr
	spaceEnd func(space uintptr)
	context  func(data unsafe.Pointer, w, h, bits, stride, space uintptr, info uint32) uintptr
	draw     func(ctx uintptr, rect cgRect, img uintptr)
	release  func(ctx uintptr)
	srgb     uintptr
}

func loadCG() error {
	cg.once.Do(func() {
		lib, err := purego.Dlopen("/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics", purego.RTLD_LAZY|purego.RTLD_GLOBAL)
		if err != nil {
			cg.err = err
			return
		}
		purego.RegisterLibFunc(&cg.width, lib, "CGImageGetWidth")
		purego.RegisterLibFunc(&cg.height, lib, "CGImageGetHeight")
		purego.RegisterLibFunc(&cg.space, lib, "CGColorSpaceCreateWithName")
		purego.RegisterLibFunc(&cg.spaceEnd, lib, "CGColorSpaceRelease")
		purego.RegisterLibFunc(&cg.context, lib, "CGBitmapContextCreate")
		purego.RegisterLibFunc(&cg.draw, lib, "CGContextDrawImage")
		purego.RegisterLibFunc(&cg.release, lib, "CGContextRelease")
		name, err := purego.Dlsym(lib, "kCGColorSpaceSRGB")
		if err != nil {
			cg.err = err
			return
		}
		// kCGColorSpaceSRGB は「名前を指す入れ物」の場所。中身（名前）を読む
		cg.srgb = **(**uintptr)(unsafe.Pointer(&name))
	})
	return cg.err
}

// capturePixels は、Web画面の今の絵を、PNGにせず画素（RGBA、1画素4バイト）のまま受け取る。
// width は絵の幅（0ならそのまま）。done はメインスレッドで1回呼ばれる。
func capturePixels(web uintptr, width int, done func(pix []byte, w, h int, err error)) {
	view := objc.ID(web)
	if view == 0 {
		done(nil, 0, 0, errors.New("Web画面が無い"))
		return
	}
	if err := loadCG(); err != nil {
		done(nil, 0, 0, err)
		return
	}
	var conf objc.ID
	if width > 0 {
		conf = objc.ID(objc.GetClass("WKSnapshotConfiguration")).Send(sel("alloc")).Send(sel("init")).Send(sel("autorelease"))
		conf.Send(sel("setSnapshotWidth:"), objc.ID(objc.GetClass("NSNumber")).Send(sel("numberWithInt:"), width))
	}
	block := objc.NewBlock(func(_ objc.Block, img objc.ID, failed objc.ID) {
		if failed != 0 || img == 0 {
			done(nil, 0, 0, errors.New("絵を撮れなかった"))
			return
		}
		pic := uintptr(img.Send(sel("CGImageForProposedRect:context:hints:"), uintptr(0), uintptr(0), uintptr(0)))
		if pic == 0 {
			done(nil, 0, 0, errors.New("撮った絵に画素が無い"))
			return
		}
		w, h := int(cg.width(pic)), int(cg.height(pic))
		if w <= 0 || h <= 0 {
			done(nil, 0, 0, errors.New("撮った絵の大きさが0"))
			return
		}
		pix := make([]byte, w*h*4)
		space := cg.space(cg.srgb)
		const noneSkipLast, byteOrder32Big = 5, 4 << 12
		ctx := cg.context(unsafe.Pointer(&pix[0]), uintptr(w), uintptr(h), 8, uintptr(w*4), space, noneSkipLast|byteOrder32Big)
		if ctx == 0 {
			cg.spaceEnd(space)
			done(nil, 0, 0, errors.New("画素を置く場所を作れない"))
			return
		}
		cg.draw(ctx, cgRect{W: float64(w), H: float64(h)}, pic)
		cg.release(ctx)
		cg.spaceEnd(space)
		done(pix, w, h, nil)
	})
	// WebKitが自分用に写しを持つので、こちらの分は渡したらすぐ手放す
	defer block.Release()
	view.Send(sel("takeSnapshotWithConfiguration:completionHandler:"), conf, block)
}
