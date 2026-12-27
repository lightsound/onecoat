package main

import "testing"

func TestTrim(t *testing.T) {
	for _, s := range [][3]int{{720, 480, 1}, {720, 490, 1}, {720, 479, 1}, {720, 475, 1}, {721, 481, 1}, {1200, 800, 1}, {1440, 960, 1}, {2400, 1600, 1}, {1200, 790, 1}, {700, 480, 0}, {720, 400, 0}} {
		r := shot{px: make([]byte, s[0]*s[1]*4), w: s[0], h: s[1]}
		err := trim(&r)
		if ok := err == nil && r.w == shotW && r.h == shotH && len(r.px) == shotW*shotH*4; ok != (s[2] == 1) {
			t.Error(s, r.w, r.h, len(r.px), err)
		}
	}
}
