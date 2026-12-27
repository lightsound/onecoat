// Package pixels は、画像の計算だけをする。窓も通信も知らない。
package pixels

// Same は、この差までを同じ色とみなす。
const Same = 6

// Changed は、前と後で色が変わった画素の数を返す。RGBAで、大きさが違うときは全部が変わったとみなす。
func Changed(before, after []byte) int {
	if len(before) != len(after) {
		return max(len(before), len(after)) / 4
	}
	n := 0
	for i := 0; i+3 < len(before); i += 4 {
		if far(before[i], after[i]) || far(before[i+1], after[i+1]) || far(before[i+2], after[i+2]) {
			n++
		}
	}
	return n
}

func far(a, b byte) bool {
	if a < b {
		a, b = b, a
	}
	return a-b > Same
}
