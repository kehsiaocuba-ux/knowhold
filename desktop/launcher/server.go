package main

import (
	"bytes"
	"compress/gzip"
	"embed"
	"encoding/json"
	"io"
	"io/fs"
	"mime"
	"net"
	"net/http"
	"path"
	"strconv"
	"strings"
	"time"
)

// The game: the files of `npm run build:web`, copied into web/ before the launcher is built. The text files (the
// scripts, styles and page) are kept gzip-compressed, as name.gz, which makes the program much smaller.
//
//go:embed all:web
var webFiles embed.FS

func init() {
	// Types some systems do not know, so the browser gets them right everywhere.
	for ext, kind := range map[string]string{
		".webmanifest": "application/manifest+json",
		".js":          "text/javascript; charset=utf-8",
		".mjs":         "text/javascript; charset=utf-8",
		".css":         "text/css; charset=utf-8",
		".svg":         "image/svg+xml",
		".woff2":       "font/woff2",
		".ico":         "image/x-icon",
		".pdf":         "application/pdf",
		".json":        "application/json",
	} {
		_ = mime.AddExtensionType(ext, kind)
	}
}

// newHandler serves the game's files, and the few addresses the page and a second launcher use to talk to this one:
//
//	GET  /__knowhold/hello  "this is Knowhold" (and its version)
//	POST /__knowhold/ping   a game window is open
//	POST /__knowhold/bye    a game window is closing
//	POST /__knowhold/show   open another game window (Knowhold was started again)
func newHandler(app *launcher) http.Handler {
	game, err := fs.Sub(webFiles, "web")
	if err != nil {
		panic(err)
	}
	files := serveFiles(game)
	mux := http.NewServeMux()
	mux.HandleFunc("/__knowhold/hello", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(map[string]string{"app": "knowhold", "version": version})
	})
	mux.HandleFunc("/__knowhold/ping", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "use POST", http.StatusMethodNotAllowed)
			return
		}
		app.life.ping(time.Now())
		w.WriteHeader(http.StatusNoContent)
	})
	mux.HandleFunc("/__knowhold/bye", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "use POST", http.StatusMethodNotAllowed)
			return
		}
		app.life.bye(time.Now())
		w.WriteHeader(http.StatusNoContent)
	})
	mux.HandleFunc("/__knowhold/show", func(w http.ResponseWriter, r *http.Request) {
		// Only another launcher asks this, with its own header: a web page elsewhere cannot send that header here
		// (the browser would first ask permission, and this program never gives it).
		if r.Method != http.MethodPost || r.Header.Get("X-Knowhold") != "show" {
			http.Error(w, "not allowed", http.StatusForbidden)
			return
		}
		go app.openWindow()
		w.WriteHeader(http.StatusNoContent)
	})
	mux.Handle("/", files)
	return guard(cacheRules(mux))
}

// serveFiles serves the game's files. A file kept compressed (name.gz) is sent as it is, compressed, to a browser
// that accepts gzip (they all do), and unpacked for anything else.
func serveFiles(game fs.FS) http.Handler {
	files := http.FileServer(http.FS(game))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		name := strings.TrimPrefix(path.Clean("/"+r.URL.Path), "/")
		if name == "" || name == "." {
			name = "index.html"
		}
		packed, err := fs.ReadFile(game, name+".gz")
		if err != nil {
			files.ServeHTTP(w, r)
			return
		}
		kind := mime.TypeByExtension(path.Ext(name))
		if kind == "" {
			kind = "application/octet-stream"
		}
		w.Header().Set("Content-Type", kind)
		w.Header().Set("Vary", "Accept-Encoding")
		if strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
			w.Header().Set("Content-Encoding", "gzip")
			w.Header().Set("Content-Length", strconv.Itoa(len(packed)))
			if r.Method != http.MethodHead {
				_, _ = w.Write(packed)
			}
			return
		}
		unpacked, err := gzip.NewReader(bytes.NewReader(packed))
		if err != nil {
			http.Error(w, "broken file", http.StatusInternalServerError)
			return
		}
		if r.Method != http.MethodHead {
			_, _ = io.Copy(w, unpacked)
		}
	})
}

// guard answers only requests made for this computer's own address. A web page that tricks the browser into
// sending requests here under another name (DNS rebinding) is turned away.
func guard(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		host := r.Host
		if h, _, err := net.SplitHostPort(r.Host); err == nil {
			host = h
		}
		if host != "127.0.0.1" && host != "localhost" && host != "[::1]" && host != "::1" {
			http.Error(w, "not allowed", http.StatusForbidden)
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		next.ServeHTTP(w, r)
	})
}

// cacheRules: the page and the service worker are always checked for a new version; the other files have a new
// name in every version, so the browser may keep them.
func cacheRules(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Path
		switch {
		case path == "/" || strings.HasSuffix(path, ".html") || path == "/sw.js" || strings.HasSuffix(path, ".webmanifest"):
			w.Header().Set("Cache-Control", "no-cache")
		case strings.HasPrefix(path, "/assets/"):
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		}
		next.ServeHTTP(w, r)
	})
}
