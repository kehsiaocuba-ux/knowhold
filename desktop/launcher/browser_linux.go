package main

import (
	"os"
	"os/exec"
)

// chromebookMarkers are files that only the Linux of a Chromebook has (its helper programs, and the ChromeOS
// version it runs on).
var chromebookMarkers = []string{"/opt/google/cros-containers", "/dev/.cros_milestone"}

// onChromebook: is this the Linux of a Chromebook?
func onChromebook() bool {
	for _, path := range chromebookMarkers {
		if _, err := os.Stat(path); err == nil {
			return true
		}
	}
	return false
}

// browserCandidates on Linux: the Chromium browsers that are installed. Without them, xdg-open opens the game in
// the usual browser. On a Chromebook the game always opens in Chrome itself (xdg-open hands it to ChromeOS), even
// if a browser was also installed in its Linux: the Chrome of the Chromebook is faster and already there.
func browserCandidates() []string {
	if onChromebook() {
		return nil
	}
	var list []string
	for _, name := range []string{"google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "microsoft-edge-stable", "brave-browser"} {
		if path, err := exec.LookPath(name); err == nil {
			list = append(list, path)
		}
	}
	return list
}

func openInBrowser(url string) error {
	return exec.Command("xdg-open", url).Start()
}

func hideConsole(cmd *exec.Cmd) {}
