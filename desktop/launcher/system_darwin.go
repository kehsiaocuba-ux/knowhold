package main

import (
	"os"
	"os/exec"
	"strings"
)

// systemLanguage: the language of macOS (an app opened from the Finder gets no LANG, so macOS is asked).
func systemLanguage() string {
	if out, err := exec.Command("defaults", "read", "-g", "AppleLocale").Output(); err == nil {
		return languageFromLocale(strings.TrimSpace(string(out)))
	}
	return languageFromLocale(os.Getenv("LANG"))
}

// showError shows a message in a small macOS dialog.
func showError(message string) {
	quoted := strings.ReplaceAll(strings.ReplaceAll(message, `\`, `\\`), `"`, `\"`)
	_ = exec.Command("osascript", "-e", `display dialog "`+quoted+`" with title "Knowhold" buttons {"OK"} default button "OK" with icon caution`).Start()
}
