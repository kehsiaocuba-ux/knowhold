package main

import (
	"sync"
	"time"
)

// lifetime decides when the launcher has nothing left to do: the game windows tell it they are open (ping, about
// every 20 seconds) and when they close (bye).
//
//   - After a "bye", the launcher waits `grace` (the page may only be reloading, or another window may still be open:
//     any ping cancels the bye).
//   - If no window has pinged for `silence` (the browser was closed without a bye, or the computer slept), it quits.
//   - If no window ever pings within `firstWait` of starting (or of the last "open a window"), it quits.
type lifetime struct {
	mu                        sync.Mutex
	started                   time.Time
	lastPing, byeAt, openedAt time.Time
	grace, silence, firstWait time.Duration
}

func newLifetime(grace, silence, firstWait time.Duration) *lifetime {
	now := time.Now()
	return &lifetime{started: now, openedAt: now, grace: grace, silence: silence, firstWait: firstWait}
}

func (l *lifetime) ping(now time.Time) {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.lastPing = now
	l.byeAt = time.Time{}
}

func (l *lifetime) bye(now time.Time) {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.byeAt = now
}

// opening: a game window is being opened (at start, from the tray, or when Knowhold is started again).
func (l *lifetime) opening() {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.openedAt = time.Now()
}

// shouldQuit gives the reason to quit now, or "" to keep running.
func (l *lifetime) shouldQuit(now time.Time) string {
	l.mu.Lock()
	defer l.mu.Unlock()
	waitingSince := l.openedAt
	if l.lastPing.After(waitingSince) {
		waitingSince = time.Time{}
	}
	switch {
	case !waitingSince.IsZero() && now.Sub(waitingSince) > l.firstWait:
		return "no game window opened"
	case waitingSince.IsZero() && !l.byeAt.IsZero() && now.Sub(l.byeAt) > l.grace:
		return "the game window was closed"
	case waitingSince.IsZero() && !l.lastPing.IsZero() && now.Sub(l.lastPing) > l.silence:
		return "no game window for a long time"
	}
	return ""
}
