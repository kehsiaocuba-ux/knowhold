package main

import (
	"os"
	"os/exec"
)

// systemLanguage: from the usual language settings of Linux.
func systemLanguage() string {
	for _, name := range []string{"LC_ALL", "LC_MESSAGES", "LANG", "LANGUAGE"} {
		if value := os.Getenv(name); value != "" && value != "C" && value != "POSIX" {
			return languageFromLocale(value)
		}
	}
	return "en"
}

// showError shows a message with the desktop's own dialog tool, when there is one (zenity or kdialog).
func showError(message string) {
	if path, err := exec.LookPath("zenity"); err == nil {
		_ = exec.Command(path, "--warning", "--title=Knowhold", "--text="+message).Start()
	} else if path, err := exec.LookPath("kdialog"); err == nil {
		_ = exec.Command(path, "--title", "Knowhold", "--sorry", message).Start()
	}
}
