package pixels

import (
	"testing"
	"testing/quick"
)

func TestSamePictureHasNoChange(t *testing.T) {
	if err := quick.Check(func(p []byte) bool { return Changed(p, p) == 0 }, nil); err != nil {
		t.Fatal(err)
	}
}

func TestOnePixel(t *testing.T) {
	a := make([]byte, 40)
	b := make([]byte, 40)
	b[9] = Same + 1
	b[20] = Same
	if n := Changed(a, b); n != 1 {
		t.Fatalf("1のはずが %d", n)
	}
}
