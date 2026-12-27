package main

import "bytes"

// 前と後の画像をくらべるGo版。Blood版（../blood/factory.blood の compare）と、同じ手順を1行ずつ対応させて書いている。
// 整数だけで計算するので、出力は1バイトも違わないはず。違ったら結果に書く。

const shotW, shotH = 720, 480 // くらべる画像の大きさ
const cellsX, cellsY = shotW / 8, shotH / 8
const statHead, statRect = 8, 12 // 全体の数字8個と、部品1つにつき12個

// 仮の選び：数字はすべて、この試作で決めた仮の値
const (
	cmpSame = 6 // 色の差がこれ以下なら同じとみなす（0〜255）
	cmpGrow = 3 // 部品の四角のまわり、何画素までを「部品の中」とみなすか（影やふちの分）
)

// 差の地図の値
const (
	markHue    = 1   // 頼んだ色の変わり方と同じ向き
	markSoft   = 2   // にじみや1画素以内のずれで説明がつく
	markHard   = 3   // はっきり変わった
	markInside = 128 // 直した部品の四角の中
)

func iabs(v int32) int32 {
	if v < 0 {
		return -v
	}
	return v
}

// envelope は、x,y のまわり3×3の一番小さい値と大きい値のあいだに p が入るか。
func envelope(img []byte, w, h, x, y int, p0, p1, p2 int32) bool {
	lo0, lo1, lo2, hi0, hi1, hi2 := int32(255), int32(255), int32(255), int32(0), int32(0), int32(0)
	for yy := max(y-1, 0); yy < min(y+2, h); yy++ {
		for xx := max(x-1, 0); xx < min(x+2, w); xx++ {
			o := (yy*w + xx) * 4
			v0, v1, v2 := int32(img[o]), int32(img[o+1]), int32(img[o+2])
			lo0, lo1, lo2 = min(lo0, v0), min(lo1, v1), min(lo2, v2)
			hi0, hi1, hi2 = max(hi0, v0), max(hi1, v1), max(hi2, v2)
		}
	}
	return p0 >= lo0-cmpSame && p0 <= hi0+cmpSame && p1 >= lo1-cmpSame && p1 <= hi1+cmpSame && p2 >= lo2-cmpSame && p2 <= hi2+cmpSame
}

// compareGo は a（前）と b（後）をくらべる。
// ask は、頼んだ色の変わり方（後−前の3個。なければ0,0,0）、直した部品の数、そのあとに部品1つにつき8個（前の x,y,幅,高さ と 後の x,y,幅,高さ）。
// 並びの先頭に直した部品、続けてほかの部品。四角を「部品の中」とみなすのは、直した部品だけ。
// out に画素ごとの差の種類と、8×8画素ごとの数（部品の外のはっきり・部品の外のにじみ・部品の中）、stats に合計を書く。
// 変わった画素の数を返す。
func compareGo(a, b []byte, w, h int, ask []int32, out []byte, stats []uint32) int {
	dir, own, rects, marks, cells := ask[:3], int(ask[3]), ask[4:], out[:w*h], out[w*h:w*h+(w/8)*(h/8)*3]
	clear(stats)
	clear(cells)
	if bytes.Equal(a, b) {
		clear(marks[:w*h])
		return 0
	}
	clear(marks[:w*h])
	n := len(rects) / 8
	for k := range own { // 直した部品の四角を塗っておく
		for side := range 2 {
			r := rects[k*8+side*4 : k*8+side*4+4]
			if r[2] <= 0 || r[3] <= 0 {
				continue
			}
			x0, x1 := max(int(r[0])-cmpGrow, 0), min(int(r[0]+r[2])+cmpGrow, w)
			for y := max(int(r[1])-cmpGrow, 0); y < min(int(r[1]+r[3])+cmpGrow, h); y++ {
				for x := x0; x < x1; x++ {
					marks[y*w+x] = markInside
				}
			}
		}
	}
	dd := dir[0]*dir[0] + dir[1]*dir[1] + dir[2]*dir[2]
	bw := w / 8
	planes := bw * (h / 8)
	total := 0
	for y := range h {
		ra, rb := a[y*w*4:(y+1)*w*4], b[y*w*4:(y+1)*w*4]
		if bytes.Equal(ra, rb) {
			continue
		}
		for x := range w {
			o := x * 4
			a0, a1, a2 := int32(ra[o]), int32(ra[o+1]), int32(ra[o+2])
			b0, b1, b2 := int32(rb[o]), int32(rb[o+1]), int32(rb[o+2])
			d0, d1, d2 := b0-a0, b1-a1, b2-a2
			if iabs(d0) <= cmpSame && iabs(d1) <= cmpSame && iabs(d2) <= cmpSame {
				continue
			}
			kind := byte(markHard)
			if dd > 0 {
				t := d0*dir[0] + d1*dir[1] + d2*dir[2] // 頼んだ向きに、どれだけ進んだか
				if t > 0 && t <= dd+dd/8 {
					e0, e1, e2 := d0-dir[0]*t/dd, d1-dir[1]*t/dd, d2-dir[2]*t/dd
					if iabs(e0) <= cmpSame*2 && iabs(e1) <= cmpSame*2 && iabs(e2) <= cmpSame*2 {
						kind = markHue
					}
				}
			}
			if kind == markHard && envelope(b, w, h, x, y, a0, a1, a2) && envelope(a, w, h, x, y, b0, b1, b2) {
				kind = markSoft
			}
			in := marks[y*w+x]
			marks[y*w+x] = in | kind
			total++
			c := (y/8)*bw + x/8
			if in != 0 {
				stats[kind+3]++
				if kind != markHue {
					cells[planes*2+c]++
				}
			} else {
				stats[kind-1]++
				if kind == markHard {
					cells[c]++
				} else if kind == markSoft {
					cells[planes+c]++
				}
			}
		}
	}
	stats[3] = uint32(total)
	for k := range n {
		r, s := rects[k*8:k*8+8], stats[statHead+k*statRect:statHead+(k+1)*statRect]
		insideGo(a, w, h, r[0:4], s[0:6])
		insideGo(b, w, h, r[4:8], s[6:12])
		x0, x1 := max(int(r[4]), 0), min(int(r[4]+r[6]), w)
		var soft, hard uint32
		for y := max(int(r[5]), 0); y < min(int(r[5]+r[7]), h); y++ {
			for x := x0; x < x1; x++ {
				k := marks[y*w+x] & 3
				if k == markSoft {
					soft++
				} else if k == markHard {
					hard++
				}
			}
		}
		s[5], s[11] = soft, hard
	}
	return total
}

// insideGo は、四角の中の広さ、りんかくの量、色の合計を数える。
func insideGo(img []byte, w, h int, r []int32, s []uint32) {
	x0, x1 := max(int(r[0]), 0), min(int(r[0]+r[2]), w)
	y0, y1 := max(int(r[1]), 0), min(int(r[1]+r[3]), h)
	var area, edge, s0, s1, s2 uint32
	for y := y0; y < y1; y++ {
		for x := x0; x < x1; x++ {
			o := (y*w + x) * 4
			g := int32(img[o+1])
			area++
			s0 += uint32(img[o])
			s1 += uint32(g)
			s2 += uint32(img[o+2])
			if x+1 < x1 {
				edge += uint32(iabs(int32(img[o+5]) - g))
			}
			if y+1 < y1 {
				edge += uint32(iabs(int32(img[o+w*4+1]) - g))
			}
		}
	}
	s[0], s[1], s[2], s[3], s[4] = area, edge, s0, s1, s2
}
