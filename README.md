# Dinchariya — Daily Rhythm

A mobile-friendly, installable Progressive Web App (PWA) for tracking a daily routine.

## Features
- Seven editable-in-code daily habits covering morning, hydration/meals, study, movement, reset, and sleep.
- Daily completion progress, seven-day average, and a streak for completing at least five habits per day.
- Seven-day history view.
- JSON export and import backups.
- Local browser storage and a basic service worker for offline use after the first successful load.
- Installable on supported mobile browsers when served over HTTPS.

## Deploy
This is a static site. Import this repository into Vercel and deploy with no build command and no output directory required (or set the output directory to the repository root if prompted). The app entry point is `index.html`.

## Data and privacy
Habit history is stored in the browser's local storage on the device. It is not sent to a server and does not sync across browsers or devices. Use **Export my data** to keep a backup before clearing browser data.

## Install on Android
After deployment, open the HTTPS site in Chrome, tap the three-dot menu, and choose **Install app** or **Add to Home screen** if available.

## Local testing
Serve the folder from a local HTTP server. Service workers and PWA installation do not work when opening the HTML directly as a `file://` URL.
