# Dinchariya — Daily Rhythm

Dinchariya is a small, installable Progressive Web App for tracking everyday habits. It is designed to be simple, private, and usable without an account.

## Features

- Track a daily routine with editable habits.
- See daily completion progress, a rolling seven-day average, and a streak.
- Review the last seven days at a glance.
- Add, rename, and remove habits.
- Export and import a JSON backup.
- Works offline after the app has been loaded once, using a service worker.
- Responsive layout for phones and desktop browsers.

## Run locally

Service workers require a secure context. The easiest local option is:

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

You can also use any static web server. No build step, package manager, database, or API key is required.

## Deploy

Deploy the repository root as a static site with GitHub Pages, Vercel, Netlify, or another static host. There is no build command or output directory. The entry point is `index.html`.

Serve the app over HTTPS to enable installation and service-worker features.

## Privacy and data

Dinchariya stores habit names and completion history in the browser's `localStorage`. The app does not include an account system, analytics, advertising, or a server-side data store. Data does not sync between browsers or devices.

- Export a backup before clearing browser data or changing devices.
- Importing a backup replaces the current local habit list and history.
- Anyone with access to the same browser profile may be able to view its local data.

## Project structure

- `index.html` — application UI and logic.
- `manifest.json` — PWA metadata.
- `sw.js` — offline caching.
- `icon.svg` — application icon.

## Contributing

Bug reports and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## Security

Please do not report security issues in public issues. See [SECURITY.md](SECURITY.md) for the reporting process.

## License

Released under the [MIT License](LICENSE).
