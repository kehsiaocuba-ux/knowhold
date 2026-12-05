//go:build windows

package main

import (
	"log"
	"runtime"
	"sync/atomic"
	"syscall"
	"unsafe"
)

// The tray icon (the notification area next to the clock), made with the Windows API directly: a hidden window
// receives the icon's clicks. A left click opens the game; a right click shows the menu: Open Knowhold, Player's
// guide, Quit Knowhold.

func init() {
	// The hidden window and the icon belong to the thread that made them, so everything stays on the main thread.
	runtime.LockOSThread()
}

var (
	shell32                    = syscall.NewLazyDLL("shell32.dll")
	procShellNotifyIconW       = shell32.NewProc("Shell_NotifyIconW")
	procGetModuleHandleW       = kernel32.NewProc("GetModuleHandleW")
	procRegisterClassExW       = user32.NewProc("RegisterClassExW")
	procCreateWindowExW        = user32.NewProc("CreateWindowExW")
	procDefWindowProcW         = user32.NewProc("DefWindowProcW")
	procDestroyWindow          = user32.NewProc("DestroyWindow")
	procGetMessageW            = user32.NewProc("GetMessageW")
	procTranslateMessage       = user32.NewProc("TranslateMessage")
	procDispatchMessageW       = user32.NewProc("DispatchMessageW")
	procPostQuitMessage        = user32.NewProc("PostQuitMessage")
	procPostMessageW           = user32.NewProc("PostMessageW")
	procCreatePopupMenu        = user32.NewProc("CreatePopupMenu")
	procAppendMenuW            = user32.NewProc("AppendMenuW")
	procSetMenuDefaultItem     = user32.NewProc("SetMenuDefaultItem")
	procTrackPopupMenu         = user32.NewProc("TrackPopupMenu")
	procDestroyMenu            = user32.NewProc("DestroyMenu")
	procSetForegroundWindow    = user32.NewProc("SetForegroundWindow")
	procGetCursorPos           = user32.NewProc("GetCursorPos")
	procLoadImageW             = user32.NewProc("LoadImageW")
	procGetSystemMetrics       = user32.NewProc("GetSystemMetrics")
	procRegisterWindowMessageW = user32.NewProc("RegisterWindowMessageW")
)

const (
	wmDestroy     = 0x0002
	wmClose       = 0x0010
	wmNull        = 0x0000
	wmLButtonUp   = 0x0202
	wmLButtonDbl  = 0x0203
	wmRButtonUp   = 0x0205
	wmContextMenu = 0x007B
	wmApp         = 0x8000
	trayMessage   = wmApp + 1 // the icon was clicked
	quitMessage   = wmApp + 2 // another part of the launcher asks to quit

	nimAdd     = 0
	nimModify  = 1
	nimDelete  = 2
	nifMessage = 0x01
	nifIcon    = 0x02
	nifTip     = 0x04
	nifInfo    = 0x10
	niifInfo   = 0x01

	mfString       = 0x0000
	mfSeparator    = 0x0800
	tpmRightButton = 0x0002
	tpmBottomAlign = 0x0020
	tpmReturnCmd   = 0x0100

	imageIcon  = 1
	smCxSmIcon = 49
	smCySmIcon = 50

	menuOpen  = 1
	menuGuide = 2
	menuQuit  = 3
)

type point struct{ x, y int32 }

type msg struct {
	hwnd     uintptr
	message  uint32
	wParam   uintptr
	lParam   uintptr
	time     uint32
	pt       point
	lPrivate uint32
}

type wndClassEx struct {
	cbSize, style                            uint32
	lpfnWndProc                              uintptr
	cbClsExtra, cbWndExtra                   int32
	hInstance, hIcon, hCursor, hbrBackground uintptr
	lpszMenuName, lpszClassName              *uint16
	hIconSm                                  uintptr
}

// notifyIconData is NOTIFYICONDATAW (976 bytes on 64-bit Windows).
type notifyIconData struct {
	cbSize           uint32
	hWnd             uintptr
	uID              uint32
	uFlags           uint32
	uCallbackMessage uint32
	hIcon            uintptr
	szTip            [128]uint16
	dwState          uint32
	dwStateMask      uint32
	szInfo           [256]uint16
	uVersion         uint32
	szInfoTitle      [64]uint16
	dwInfoFlags      uint32
	guidItem         [16]byte
	hBalloonIcon     uintptr
}

// Windows reads the icon data by its size: this line stops the build if the layout above is ever wrong.
var _ = [1]struct{}{}[unsafe.Sizeof(notifyIconData{})-976]

// The hidden window of the tray icon, once it exists (0 before), so other goroutines can post to it.
var trayWindow atomic.Uintptr

func utf16(s string) *uint16 {
	p, _ := syscall.UTF16PtrFromString(s)
	return p
}

// copyUTF16 puts a text into a fixed-size field of the icon data, cut short if needed.
func copyUTF16(dst []uint16, s string) {
	src, _ := syscall.UTF16FromString(s)
	if len(src) > len(dst) {
		src = src[:len(dst)-1]
		src = append(src, 0)
	}
	copy(dst, src)
}

// runTray shows the tray icon and handles its clicks until the launcher quits.
func runTray(app *launcher) {
	// Without these parts of Windows (never missing on a real Windows) there is no tray icon, but the game still runs.
	for _, dll := range []*syscall.LazyDLL{user32, shell32, kernel32} {
		if err := dll.Load(); err != nil {
			log.Printf("no tray icon: %v", err)
			<-app.quit
			return
		}
	}
	t := texts()
	instance, _, _ := procGetModuleHandleW.Call(0)
	taskbarCreated, _, _ := procRegisterWindowMessageW.Call(uintptr(unsafe.Pointer(utf16("TaskbarCreated"))))
	// The icon built into the launcher (resource 1, see winres/knowhold.rc), at the small size of this screen.
	cx, _, _ := procGetSystemMetrics.Call(smCxSmIcon)
	cy, _, _ := procGetSystemMetrics.Call(smCySmIcon)
	icon, _, _ := procLoadImageW.Call(instance, 1, imageIcon, cx, cy, 0)

	data := notifyIconData{uID: 1, uFlags: nifMessage | nifIcon | nifTip, uCallbackMessage: trayMessage, hIcon: icon}
	data.cbSize = uint32(unsafe.Sizeof(data))
	copyUTF16(data.szTip[:], t.tip)
	addIcon := func() {
		if ok, _, err := procShellNotifyIconW.Call(nimAdd, uintptr(unsafe.Pointer(&data))); ok == 0 {
			log.Printf("tray icon not added: %v", err)
		}
	}

	showMenu := func(hwnd uintptr) {
		menu, _, _ := procCreatePopupMenu.Call()
		_, _, _ = procAppendMenuW.Call(menu, mfString, menuOpen, uintptr(unsafe.Pointer(utf16(t.open))))
		_, _, _ = procAppendMenuW.Call(menu, mfString, menuGuide, uintptr(unsafe.Pointer(utf16(t.guide))))
		_, _, _ = procAppendMenuW.Call(menu, mfSeparator, 0, 0)
		_, _, _ = procAppendMenuW.Call(menu, mfString, menuQuit, uintptr(unsafe.Pointer(utf16(t.quit))))
		_, _, _ = procSetMenuDefaultItem.Call(menu, menuOpen, 0)
		var p point
		_, _, _ = procGetCursorPos.Call(uintptr(unsafe.Pointer(&p)))
		// Without this the menu would not close when clicking somewhere else.
		_, _, _ = procSetForegroundWindow.Call(hwnd)
		choice, _, _ := procTrackPopupMenu.Call(menu, tpmRightButton|tpmBottomAlign|tpmReturnCmd, uintptr(p.x), uintptr(p.y), 0, hwnd, 0)
		_, _, _ = procPostMessageW.Call(hwnd, wmNull, 0, 0)
		_, _, _ = procDestroyMenu.Call(menu)
		switch choice {
		case menuOpen:
			go app.openWindow()
		case menuGuide:
			go app.openGuide()
		case menuQuit:
			log.Printf("quit from the tray")
			quitApp(app)
		}
	}

	wndProc := syscall.NewCallback(func(hwnd, message, wParam, lParam uintptr) uintptr {
		switch {
		case message == trayMessage:
			switch lParam {
			case wmLButtonUp, wmLButtonDbl:
				go app.openWindow()
			case wmRButtonUp, wmContextMenu:
				showMenu(hwnd)
			}
			return 0
		case message == quitMessage || message == wmClose:
			_, _, _ = procShellNotifyIconW.Call(nimDelete, uintptr(unsafe.Pointer(&data)))
			_, _, _ = procDestroyWindow.Call(hwnd)
			return 0
		case message == wmDestroy:
			_, _, _ = procPostQuitMessage.Call(0)
			return 0
		case taskbarCreated != 0 && message == taskbarCreated:
			// Explorer was restarted: the icon has to be added again.
			addIcon()
			return 0
		}
		ret, _, _ := procDefWindowProcW.Call(hwnd, message, wParam, lParam)
		return ret
	})

	class := wndClassEx{lpfnWndProc: wndProc, hInstance: instance, lpszClassName: utf16("KnowholdTray"), hIcon: icon, hIconSm: icon}
	class.cbSize = uint32(unsafe.Sizeof(class))
	if atom, _, err := procRegisterClassExW.Call(uintptr(unsafe.Pointer(&class))); atom == 0 {
		log.Printf("no tray (class): %v", err)
		<-app.quit
		return
	}
	hwnd, _, err := procCreateWindowExW.Call(0, uintptr(unsafe.Pointer(utf16("KnowholdTray"))), uintptr(unsafe.Pointer(utf16("Knowhold"))),
		0, 0, 0, 0, 0, 0, 0, instance, 0)
	if hwnd == 0 {
		log.Printf("no tray (window): %v", err)
		<-app.quit
		return
	}
	data.hWnd = hwnd
	trayWindow.Store(hwnd)
	addIcon()

	// The first time, a small note says that Knowhold is running and where its icon is.
	if s := loadSettings(); !s.Welcomed {
		s.Welcomed = true
		saveSettings(s)
		note := data
		note.uFlags = nifInfo
		note.dwInfoFlags = niifInfo
		copyUTF16(note.szInfoTitle[:], t.runningTitle)
		copyUTF16(note.szInfo[:], t.runningBody)
		_, _, _ = procShellNotifyIconW.Call(nimModify, uintptr(unsafe.Pointer(&note)))
	}

	var m msg
	for {
		got, _, _ := procGetMessageW.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0)
		if int32(got) <= 0 {
			break
		}
		_, _, _ = procTranslateMessage.Call(uintptr(unsafe.Pointer(&m)))
		_, _, _ = procDispatchMessageW.Call(uintptr(unsafe.Pointer(&m)))
	}
}

// quitApp stops the launcher: the tray icon goes away and the program ends.
func quitApp(app *launcher) {
	app.stop()
	if hwnd := trayWindow.Load(); hwnd != 0 {
		_, _, _ = procPostMessageW.Call(hwnd, quitMessage, 0, 0)
	}
}
