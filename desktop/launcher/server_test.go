package main

import (
	"bytes"
	"compress/gzip"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
	"time"
)

func TestServer(t *testing.T) {
	app := &launcher{url: "http://127.0.0.1:41713/", life: newLifetime(time.Minute, time.Minute, time.Minute), quit: make(chan struct{})}
	handler := newHandler(app)
	do := func(method, path, host string, header map[string]string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, "http://"+host+path, nil)
		for k, v := range header {
			req.Header.Set(k, v)
		}
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		return rec
	}

	t.Run("says it is Knowhold", func(t *testing.T) {
		rec := do(http.MethodGet, "/__knowhold/hello", "127.0.0.1:41713", nil)
		if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"app":"knowhold"`) {
			t.Fatalf("got %d %s", rec.Code, rec.Body.String())
		}
	})

	t.Run("serves the game's files", func(t *testing.T) {
		rec := do(http.MethodGet, "/README.md", "127.0.0.1:41713", nil)
		if rec.Code != http.StatusOK {
			t.Fatalf("got %d", rec.Code)
		}
	})

	t.Run("turns away requests for another host name", func(t *testing.T) {
		rec := do(http.MethodGet, "/__knowhold/hello", "evil.example:41713", nil)
		if rec.Code != http.StatusForbidden {
			t.Fatalf("got %d", rec.Code)
		}
	})

	t.Run("opens a window only when another launcher asks, with its header", func(t *testing.T) {
		if rec := do(http.MethodPost, "/__knowhold/show", "127.0.0.1:41713", nil); rec.Code != http.StatusForbidden {
			t.Fatalf("without the header: got %d", rec.Code)
		}
	})

	t.Run("ping and bye reach the lifetime", func(t *testing.T) {
		if rec := do(http.MethodPost, "/__knowhold/ping", "127.0.0.1:41713", nil); rec.Code != http.StatusNoContent {
			t.Fatalf("ping: got %d", rec.Code)
		}
		if app.life.lastPing.IsZero() {
			t.Fatal("the ping was not counted")
		}
		if rec := do(http.MethodPost, "/__knowhold/bye", "127.0.0.1:41713", nil); rec.Code != http.StatusNoContent {
			t.Fatalf("bye: got %d", rec.Code)
		}
		if app.life.byeAt.IsZero() {
			t.Fatal("the bye was not counted")
		}
		if rec := do(http.MethodGet, "/__knowhold/ping", "127.0.0.1:41713", nil); rec.Code != http.StatusMethodNotAllowed {
			t.Fatalf("GET ping: got %d", rec.Code)
		}
	})
}

func TestLanguageFromLocale(t *testing.T) {
	for locale, want := range map[string]string{"es_MX.UTF-8": "es", "fr-CA": "fr", "de_DE": "en", "": "en", "en_US": "en"} {
		if got := languageFromLocale(locale); got != want {
			t.Errorf("%q: got %q, want %q", locale, got, want)
		}
	}
}

func TestCompressedFiles(t *testing.T) {
	var packed bytes.Buffer
	zw := gzip.NewWriter(&packed)
	_, _ = zw.Write([]byte("console.log('hi')"))
	_ = zw.Close()
	game := fstest.MapFS{
		"assets/app.js.gz": {Data: packed.Bytes()},
		"index.html.gz":    {Data: packed.Bytes()},
		"icon.png":         {Data: []byte("png")},
	}
	handler := serveFiles(game)
	get := func(path, encoding string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodGet, "http://127.0.0.1"+path, nil)
		if encoding != "" {
			req.Header.Set("Accept-Encoding", encoding)
		}
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		return rec
	}
	rec := get("/assets/app.js", "gzip, deflate, br")
	if rec.Header().Get("Content-Encoding") != "gzip" || !bytes.Equal(rec.Body.Bytes(), packed.Bytes()) {
		t.Fatalf("a browser should get the compressed file: %v", rec.Header())
	}
	if !strings.HasPrefix(rec.Header().Get("Content-Type"), "text/javascript") {
		t.Fatalf("type: %q", rec.Header().Get("Content-Type"))
	}
	if rec := get("/assets/app.js", ""); rec.Body.String() != "console.log('hi')" {
		t.Fatalf("without gzip the file should be unpacked, got %q", rec.Body.String())
	}
	if rec := get("/", "gzip"); rec.Header().Get("Content-Encoding") != "gzip" || !strings.HasPrefix(rec.Header().Get("Content-Type"), "text/html") {
		t.Fatalf("the page: %v", rec.Header())
	}
	if rec := get("/icon.png", "gzip"); rec.Body.String() != "png" || rec.Header().Get("Content-Encoding") != "" {
		t.Fatalf("a picture is served as it is: %v %q", rec.Header(), rec.Body.String())
	}
}
