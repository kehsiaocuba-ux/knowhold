// Knowhold launcher: the desktop version of Knowhold.
//
// The whole game (the files of `npm run build:web`) is built into this one program. When it starts, it serves the
// game to this computer only (http://127.0.0.1:41713) and opens it in an app window: Microsoft Edge or Google
// Chrome without their address bar, or else the usual web browser. On Windows it shows an icon in the tray (next to
// the clock) with a menu: open the game, open the player's guide, quit.
//
// The page tells the launcher it is still open (a "ping" every 20 seconds, and "bye" when it closes), so the
// launcher closes by itself a little while after the last game window is closed. Starting Knowhold a second time
// only opens a new game window.
//
// The address always uses the same port, because the browser keeps the saved games, the Hall of Fame and the
// options for each address: with another port they would seem to be gone.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"time"
)

// version is set when the launcher is built (-ldflags "-X main.version=...").
var version = "dev"

// The port of the game's address. If another program already uses it, the next few are tried.
const defaultPort = 41713

func main() {
	port := flag.Int("port", defaultPort, "the port of the game's address (http://127.0.0.1:PORT)")
	noWindow := flag.Bool("no-window", false, "do not open a game window (for tests)")
	grace := flag.Duration("grace", 60*time.Second, "how long to wait after the last game window closed before quitting")
	silence := flag.Duration("silence", 6*time.Minute, "quit when no game window has been heard from for this long")
	firstWait := flag.Duration("first-wait", 10*time.Minute, "quit if no game window opens within this time")
	showVersion := flag.Bool("version", false, "print the version and quit")
	flag.Parse()
	if *showVersion {
		fmt.Println("Knowhold", version)
		return
	}
	setupLog()
	log.Printf("Knowhold %s starting", version)

	listener, url, err := listen(*port)
	if err != nil {
		var running runningError
		if errors.As(err, &running) {
			// Knowhold is already running: ask it to open another game window, and stop here.
			log.Printf("already running at %s", running.url)
			if !*noWindow {
				askToShow(running.url)
			}
			return
		}
		log.Printf("cannot start: %v", err)
		showError(texts().cannotStart + "\n\n" + err.Error())
		os.Exit(1)
	}
	log.Printf("serving the game at %s", url)

	life := newLifetime(*grace, *silence, *firstWait)
	app := &launcher{url: url, life: life, quit: make(chan struct{})}
	server := &http.Server{Handler: newHandler(app), ReadHeaderTimeout: 10 * time.Second}
	go func() {
		if err := server.Serve(listener); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Printf("server stopped: %v", err)
		}
	}()
	if !*noWindow {
		app.openWindow()
	}
	go app.watch()
	// Stopped from outside (Ctrl+C, logging out, shutting down): quit cleanly.
	signals := make(chan os.Signal, 1)
	signal.Notify(signals, os.Interrupt, syscall.SIGTERM)
	go func() {
		<-signals
		quitApp(app)
	}()

	// On Windows the tray icon runs here until Quit; elsewhere this waits for the quit signal.
	runTray(app)

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	_ = server.Shutdown(ctx)
	log.Printf("Knowhold stopped")
}

// launcher is the running program: the game's address, when to quit, and the quit signal.
type launcher struct {
	url      string
	life     *lifetime
	quit     chan struct{}
	stopOnce sync.Once
}

// openWindow opens a game window (an app window of Edge or Chrome, or a browser tab).
func (a *launcher) openWindow() {
	a.life.opening()
	if err := openAppWindow(a.url); err != nil {
		log.Printf("cannot open a window: %v", err)
		showError(texts().noBrowser + "\n\n" + a.url)
	}
}

// openGuide opens the player's guide (PDF) in the language of the computer.
func (a *launcher) openGuide() {
	if err := openInBrowser(a.url + "guide/knowhold-guide-" + systemLanguage() + ".pdf"); err != nil {
		log.Printf("cannot open the guide: %v", err)
	}
}

// stop asks the launcher to quit (once).
func (a *launcher) stop() {
	a.stopOnce.Do(func() { close(a.quit) })
}

// watch quits the launcher once no game window is open any more.
func (a *launcher) watch() {
	for {
		select {
		case <-a.quit:
			return
		case <-time.After(2 * time.Second):
			if why := a.life.shouldQuit(time.Now()); why != "" {
				log.Printf("quitting: %s", why)
				quitApp(a)
				return
			}
		}
	}
}

// runningError says that Knowhold already runs at an address.
type runningError struct{ url string }

func (e runningError) Error() string { return "Knowhold is already running at " + e.url }

// listen opens the game's address: the given port, or one of the next few when another program uses it.
// If Knowhold itself is already there, it returns a runningError.
func listen(port int) (net.Listener, string, error) {
	var firstErr error
	for p := port; p < port+10; p++ {
		url := fmt.Sprintf("http://127.0.0.1:%d/", p)
		l, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", p))
		if err == nil {
			return l, url, nil
		}
		if firstErr == nil {
			firstErr = err
		}
		if isKnowhold(url) {
			return nil, "", runningError{url}
		}
	}
	return nil, "", firstErr
}

// isKnowhold tells whether the program at an address is Knowhold (it answers /__knowhold/hello).
func isKnowhold(url string) bool {
	client := http.Client{Timeout: 2 * time.Second}
	resp, err := client.Get(url + "__knowhold/hello")
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	var hello struct{ App string }
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
	return json.Unmarshal(body, &hello) == nil && hello.App == "knowhold"
}

// askToShow asks the Knowhold that is already running to open another game window.
func askToShow(url string) {
	req, err := http.NewRequest(http.MethodPost, url+"__knowhold/show", nil)
	if err != nil {
		return
	}
	req.Header.Set("X-Knowhold", "show")
	client := http.Client{Timeout: 5 * time.Second}
	if resp, err := client.Do(req); err == nil {
		resp.Body.Close()
	}
}

// dataDir is where the launcher keeps its log and settings: %LOCALAPPDATA%\Knowhold on Windows,
// ~/Library/Application Support/Knowhold on macOS and ~/.config/knowhold on Linux.
func dataDir() string {
	base, err := os.UserConfigDir()
	if err != nil {
		base = os.TempDir()
	}
	if local := os.Getenv("LOCALAPPDATA"); local != "" {
		base = local
	}
	name := "Knowhold"
	if strings.HasSuffix(base, ".config") {
		name = "knowhold"
	}
	dir := filepath.Join(base, name)
	_ = os.MkdirAll(dir, 0o755)
	return dir
}

// setupLog writes the log to launcher.log in the data folder (started again when it grows past 1 MB).
func setupLog() {
	path := filepath.Join(dataDir(), "launcher.log")
	if info, err := os.Stat(path); err == nil && info.Size() > 1<<20 {
		_ = os.Remove(path)
	}
	f, err := os.OpenFile(path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
	if err != nil {
		return
	}
	log.SetOutput(io.MultiWriter(f, os.Stderr))
	log.SetFlags(log.LstdFlags)
}
