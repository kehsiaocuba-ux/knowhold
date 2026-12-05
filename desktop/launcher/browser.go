package main

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
)

// The game window is an "app window" of a Chromium browser (Edge, Chrome, Brave, Chromium): a window without tabs
// or an address bar, with the game's own icon. The same browser is used every time, because each browser keeps its
// own saved games; the first one found is remembered in the data folder.

// appWindowFlags: the game's address in an app window of a good size.
func appWindowFlags(url string) []string {
	return []string{"--app=" + url, "--window-size=1366,900", "--no-first-run", "--no-default-browser-check"}
}

type settings struct {
	// Browser is the browser program chosen the first time.
	Browser string `json:"browser,omitempty"`
	// Welcomed is true once the tray's "Knowhold is running" note has been shown.
	Welcomed bool `json:"welcomed,omitempty"`
}

func settingsPath() string { return filepath.Join(dataDir(), "settings.json") }

func loadSettings() settings {
	var s settings
	if data, err := os.ReadFile(settingsPath()); err == nil {
		_ = json.Unmarshal(data, &s)
	}
	return s
}

func saveSettings(s settings) {
	if data, err := json.MarshalIndent(s, "", "  "); err == nil {
		_ = os.WriteFile(settingsPath(), data, 0o644)
	}
}

// chooseBrowser picks the browser for the game window: the one used before if it is still there, or else the first
// one found (see browserCandidates for each system). "" means none was found.
func chooseBrowser() string {
	s := loadSettings()
	if s.Browser != "" && fileExists(s.Browser) {
		return s.Browser
	}
	for _, path := range browserCandidates() {
		if fileExists(path) {
			s.Browser = path
			saveSettings(s)
			return path
		}
	}
	return ""
}

// openAppWindow opens the game in an app window, or in the usual web browser when no Chromium browser was found.
func openAppWindow(url string) error {
	if browser := chooseBrowser(); browser != "" {
		cmd := exec.Command(browser, appWindowFlags(url)...)
		hideConsole(cmd)
		if err := cmd.Start(); err == nil {
			go func() { _ = cmd.Wait() }()
			return nil
		}
	}
	return openInBrowser(url)
}

func fileExists(path string) bool {
	info, err := os.Stat(path)
	return err == nil && !info.IsDir()
}
