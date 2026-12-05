package main

import (
	"os"
	"path/filepath"
	"testing"
)

// On a Chromebook the game opens in the Chromebook's own Chrome, never in a browser installed in its Linux.
func TestChromebookUsesItsOwnChrome(t *testing.T) {
	saved := chromebookMarkers
	defer func() { chromebookMarkers = saved }()

	marker := filepath.Join(t.TempDir(), "cros-containers")
	chromebookMarkers = []string{marker}
	if onChromebook() {
		t.Fatal("no marker: not a Chromebook")
	}
	if err := os.Mkdir(marker, 0o755); err != nil {
		t.Fatal(err)
	}
	if !onChromebook() {
		t.Fatal("with the marker: a Chromebook")
	}
	if list := browserCandidates(); len(list) != 0 {
		t.Fatalf("a Chromebook should use xdg-open, got %v", list)
	}
}
