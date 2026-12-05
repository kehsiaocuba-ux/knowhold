//go:build !windows

package main

// runTray: macOS and Linux have no tray icon here; the launcher waits until it quits by itself (the game window
// was closed) or is asked to stop.
func runTray(app *launcher) {
	<-app.quit
}

// quitApp stops the launcher.
func quitApp(app *launcher) {
	app.stop()
}
