package main

import (
	"syscall"
	"unsafe"
)

var (
	kernel32                     = syscall.NewLazyDLL("kernel32.dll")
	procGetUserDefaultUILanguage = kernel32.NewProc("GetUserDefaultUILanguage")
	user32                       = syscall.NewLazyDLL("user32.dll")
	procMessageBoxW              = user32.NewProc("MessageBoxW")
)

// systemLanguage: the language of Windows' menus and windows.
func systemLanguage() string {
	if procGetUserDefaultUILanguage.Find() != nil {
		return "en"
	}
	id, _, _ := procGetUserDefaultUILanguage.Call()
	switch id & 0x3ff { // the primary language
	case 0x0a:
		return "es"
	case 0x0c:
		return "fr"
	}
	return "en"
}

// showError shows a message in a small Windows message box.
func showError(message string) {
	if procMessageBoxW.Find() != nil {
		return
	}
	text, _ := syscall.UTF16PtrFromString(message)
	title, _ := syscall.UTF16PtrFromString("Knowhold")
	const mbIconWarning = 0x30
	_, _, _ = procMessageBoxW.Call(0, uintptr(unsafe.Pointer(text)), uintptr(unsafe.Pointer(title)), mbIconWarning)
}
