# Testing guide

This document separates automated checks from manual browser checks. A green unit-test run does not prove that every browser's PWA implementation behaves identically.

## Automated checks

Use Node.js 20 or newer:

```bash
npm test
```

The command checks the browser entry module's syntax and runs the built-in Node test suite against `core.js`.

The suite covers:

- Local calendar date keys and month/year boundaries.
- State normalization and malformed data rejection.
- Versioned backup validation.
- Daily progress and empty routines.
- Qualification thresholds for short and long habit lists.
- Streak behavior and current-day grace.
- Rolling averages and recent-history ordering.

## Manual browser checklist

Run the app from localhost or an HTTPS static host.

### Core routine

- [ ] First visit shows the starter habits.
- [ ] Checking and unchecking a habit updates progress immediately.
- [ ] Refreshing the page preserves changes.
- [ ] Add, rename, and remove a habit.
- [ ] Removing a habit also removes its completion entries.
- [ ] An empty habit list displays a useful empty state.

### History and dates

- [ ] A day qualifies at five completed habits, or all habits when fewer than five exist.
- [ ] An unfinished current day does not prematurely erase a streak.
- [ ] The seven-day history is ordered oldest to newest.
- [ ] Date labels remain correct around midnight and month boundaries.

### Backups

- [ ] Export a backup and inspect that it contains no unrelated browser data.
- [ ] Import a valid backup and confirm the replacement warning.
- [ ] Cancel import and confirm the current data remains unchanged.
- [ ] Try malformed JSON, an unsupported version, duplicate IDs, and unknown habit references.
- [ ] Confirm invalid files do not replace the current routine.

### Offline and installation

- [ ] Load the app online once and wait for the service worker to activate.
- [ ] Reload once while online so the app shell is cached.
- [ ] Disconnect the network and reopen the app.
- [ ] Confirm the app UI and habit data remain available offline.
- [ ] Check installation on supported browsers over HTTPS.

### Accessibility and responsive layout

- [ ] Navigate all controls using only a keyboard.
- [ ] Confirm focus indicators are visible.
- [ ] Confirm checkboxes have associated labels.
- [ ] Test at a narrow phone viewport and at desktop width.
- [ ] Check browser zoom at 200%.

## Reporting results

When opening a bug report, include browser/version, device, whether the app was installed, whether the issue happened offline, and reproducible steps. Do not attach personal habit backups.
