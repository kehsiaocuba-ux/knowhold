package main

import (
	"os"
	"os/exec"
	"path/filepath"
)

// browserCandidates on macOS: Google Chrome, Microsoft Edge, Brave and Chromium, in Applications or the user's own
// Applications folder. Without them the game opens in Safari (in a tab).
func browserCandidates() []string {
	apps := []struct{ app, bin string }{
		{"Google Chrome.app", "Google Chrome"},
		{"Microsoft Edge.app", "Microsoft Edge"},
		{"Brave Browser.app", "Brave Browser"},
		{"Chromium.app", "Chromium"},
	}
	var list []string
	home, _ := os.UserHomeDir()
	for _, dir := range []string{"/Applications", filepath.Join(home, "Applications")} {
		for _, a := range apps {
			list = append(list, filepath.Join(dir, a.app, "Contents", "MacOS", a.bin))
		}
	}
	return list
}

func openInBrowser(url string) error {
	return exec.Command("open", url).Start()
}

func hideConsole(cmd *exec.Cmd) {}
