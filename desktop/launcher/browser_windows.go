package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
)

// browserCandidates on Windows: Microsoft Edge first (it comes with Windows 10 and 11, so the game always opens in
// the same browser), then Google Chrome, Brave and Chromium.
func browserCandidates() []string {
	var list []string
	for _, base := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), os.Getenv("LOCALAPPDATA")} {
		if base == "" {
			continue
		}
		list = append(list,
			filepath.Join(base, "Microsoft", "Edge", "Application", "msedge.exe"),
			filepath.Join(base, "Google", "Chrome", "Application", "chrome.exe"),
			filepath.Join(base, "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
			filepath.Join(base, "Chromium", "Application", "chrome.exe"),
		)
	}
	return list
}

// openInBrowser opens an address (or a file) in the usual program for it.
func openInBrowser(url string) error {
	cmd := exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	hideConsole(cmd)
	return cmd.Start()
}

// hideConsole stops a black console window from flashing up.
func hideConsole(cmd *exec.Cmd) {
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000} // CREATE_NO_WINDOW
}
