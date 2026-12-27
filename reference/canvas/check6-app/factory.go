package main

// 画像工場のGo版。Blood版（../factory/factory.blood）と、同じ手順を1行ずつ対応させて書いている。
// 整数だけで計算するので、出力は1バイトも違わないはず。違ったら結果に書く。

const madeLen = 172800 + 19200 + 4800 + 1200 + 320 // 720×480 と、240×160・120×80・60×40・30×20 のBC1

// spans は、n 個を m 個に縮めるときの、始まりの位置と重み。重みの合計は必ず256。
func spans(n, m int) (starts, offsets, weights []uint32) {
	starts = make([]uint32, 0, m+1)
	offsets = make([]uint32, 0, m+1)
	weights = make([]uint32, 0, n+m*2)
	for i := range m {
		a, b := i*n*256/m, (i+1)*n*256/m
		first, last := a/256, (b+255)/256
		starts = append(starts, uint32(first))
		offsets = append(offsets, uint32(len(weights)))
		used := 0
		for p := first; p < last; p++ {
			upto := (min((p+1)*256, b) - a) * 256 / (b - a)
			weights = append(weights, uint32(upto-used))
			used = upto
		}
	}
	offsets = append(offsets, uint32(len(weights)))
	return
}

func across(row []byte, starts, offsets, weights, line []uint32, dw int) {
	for x := range dw {
		var r, g, b uint32
		at := int(starts[x]) * 4
		for k := offsets[x]; k < offsets[x+1]; k++ {
			w := weights[k]
			r += uint32(row[at]) * w
			g += uint32(row[at+1]) * w
			b += uint32(row[at+2]) * w
			at += 4
		}
		line[x*3] = r
		line[x*3+1] = g
		line[x*3+2] = b
	}
}

// shrink は面積平均の縮小。
func shrink(src []byte, sw, sh int, out []byte, dw, dh int) {
	starts, offsets, weights := spans(sw, dw)
	vstarts, voffsets, vweights := spans(sh, dh)
	line, acc := make([]uint32, dw*3), make([]uint32, dw*3)
	have := sh
	for y := range dh {
		clear(acc)
		from, to := int(voffsets[y]), int(voffsets[y+1])
		first := int(vstarts[y])
		for k := range to - from {
			if row := first + k; row != have {
				across(src[row*sw*4:(row+1)*sw*4], starts, offsets, weights, line, dw)
				have = row
			}
			w := vweights[from+k]
			for i, v := range line {
				acc[i] += v * w
			}
		}
		dst := out[y*dw*4 : (y+1)*dw*4]
		for x := range dw {
			dst[x*4] = byte((acc[x*3] + 32768) >> 16)
			dst[x*4+1] = byte((acc[x*3+1] + 32768) >> 16)
			dst[x*4+2] = byte((acc[x*3+2] + 32768) >> 16)
			dst[x*4+3] = 255
		}
	}
}

// bc1 は、4×4画素を8バイトにする。
func bc1(src []byte, w, h int, out []byte) {
	bw, bh := (w+3)/4, (h+3)/4
	var px [48]int32
	for by := range bh {
		for bx := range bw {
			for y := range 4 {
				sy := min(by*4+y, h-1)
				for x := range 4 {
					s, d := (sy*w+min(bx*4+x, w-1))*4, (y*4+x)*3
					px[d] = int32(src[s])
					px[d+1] = int32(src[s+1])
					px[d+2] = int32(src[s+2])
				}
			}
			o := (by*bw + bx) * 8
			block(&px, out[o:o+8])
		}
	}
}

func block(px *[48]int32, out []byte) {
	lo, hi := [3]int32{255, 255, 255}, [3]int32{}
	for i := range 16 {
		for c := range 3 {
			v := px[i*3+c]
			lo[c] = min(lo[c], v)
			hi[c] = max(hi[c], v)
		}
	}
	mg, mr, mb := (lo[1]+hi[1])/2, (lo[0]+hi[0])/2, (lo[2]+hi[2])/2
	var cr, cb int32
	for i := range 16 {
		g := px[i*3+1] - mg
		cr += (px[i*3] - mr) * g
		cb += (px[i*3+2] - mb) * g
	}
	for c := range 3 {
		inset := (hi[c] - lo[c]) / 16
		lo[c] += inset
		hi[c] -= inset
	}
	if cr < 0 {
		lo[0], hi[0] = hi[0], lo[0]
	}
	if cb < 0 {
		lo[2], hi[2] = hi[2], lo[2]
	}
	r0, g0, b0 := (hi[0]*31+127)/255, (hi[1]*63+127)/255, (hi[2]*31+127)/255
	r1, g1, b1 := (lo[0]*31+127)/255, (lo[1]*63+127)/255, (lo[2]*31+127)/255
	c0, c1 := r0<<11|g0<<5|b0, r1<<11|g1<<5|b1
	var bits uint32
	if c0 != c1 {
		if c0 < c1 {
			c0, c1, r0, r1, g0, g1, b0, b1 = c1, c0, r1, r0, g1, g0, b1, b0
		}
		ar, ag, ab := r0*255/31, g0*255/63, b0*255/31
		dr, dg, db := r1*255/31-ar, g1*255/63-ag, b1*255/31-ab
		l := dr*dr + dg*dg + db*db
		for i := range 16 {
			t := (px[i*3]-ar)*dr + (px[i*3+1]-ag)*dg + (px[i*3+2]-ab)*db
			k := max(0, min(3, (t*6+l)/(l*2)))
			code := uint32(k + 1)
			if k == 0 {
				code = 0
			} else if k == 3 {
				code = 1
			}
			bits |= code << (i * 2)
		}
	}
	out[0], out[1], out[2], out[3] = byte(c0), byte(c0>>8), byte(c1), byte(c1>>8)
	out[4], out[5], out[6], out[7] = byte(bits), byte(bits>>8), byte(bits>>16), byte(bits>>24)
}

// makeGo は1画面分。720×480 と、240×160 からの4段を作り、続けて out に並べる。
func makeGo(src []byte, sw, sh int, out []byte) int {
	fw, fh := 720, 480
	from := make([]byte, fw*fh*4)
	shrink(src, sw, sh, from, fw, fh)
	bc1(from, fw, fh, out[:172800])
	at := 172800
	w, h := 240, 160
	for range 4 {
		to := make([]byte, w*h*4)
		shrink(from, fw, fh, to, w, h)
		n := ((w + 3) / 4) * ((h + 3) / 4) * 8
		bc1(to, w, h, out[at:at+n])
		at += n
		from, fw, fh = to, w, h
		w, h = w/2, h/2
	}
	return at
}
