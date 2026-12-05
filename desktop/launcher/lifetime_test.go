package main

import (
	"testing"
	"time"
)

func TestLifetime(t *testing.T) {
	at := func(l *lifetime, d time.Duration) time.Time { return l.started.Add(d) }

	t.Run("keeps running while a window pings, quits a while after it says bye", func(t *testing.T) {
		l := newLifetime(60*time.Second, 6*time.Minute, 10*time.Minute)
		l.ping(at(l, 5*time.Second))
		l.ping(at(l, 25*time.Second))
		if why := l.shouldQuit(at(l, 40*time.Second)); why != "" {
			t.Fatalf("quit too early: %s", why)
		}
		l.bye(at(l, 50*time.Second))
		if why := l.shouldQuit(at(l, 100*time.Second)); why != "" {
			t.Fatalf("quit before the grace time: %s", why)
		}
		if why := l.shouldQuit(at(l, 111*time.Second)); why != "the game window was closed" {
			t.Fatalf("want quit after the grace time, got %q", why)
		}
	})

	t.Run("a ping after a bye (a reload, or another window) keeps it running", func(t *testing.T) {
		l := newLifetime(60*time.Second, 6*time.Minute, 10*time.Minute)
		l.ping(at(l, 5*time.Second))
		l.bye(at(l, 10*time.Second))
		l.ping(at(l, 12*time.Second))
		if why := l.shouldQuit(at(l, 2*time.Minute)); why != "" {
			t.Fatalf("quit although a window is open: %s", why)
		}
	})

	t.Run("quits when no window has been heard from for a long time", func(t *testing.T) {
		l := newLifetime(60*time.Second, 6*time.Minute, 10*time.Minute)
		l.ping(at(l, 5*time.Second))
		if why := l.shouldQuit(at(l, 7*time.Minute)); why != "no game window for a long time" {
			t.Fatalf("got %q", why)
		}
	})

	t.Run("quits when no window ever opens", func(t *testing.T) {
		l := newLifetime(60*time.Second, 6*time.Minute, 10*time.Minute)
		if why := l.shouldQuit(at(l, 9*time.Minute)); why != "" {
			t.Fatalf("quit too early: %s", why)
		}
		if why := l.shouldQuit(at(l, 11*time.Minute)); why != "no game window opened" {
			t.Fatalf("got %q", why)
		}
	})
}
