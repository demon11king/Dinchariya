# Dinchariya

**A local-first, privacy-respecting daily habit tracker.**

Dinchariya helps you build a routine at your own pace. It runs in your browser, works offline after its app shell is cached, and keeps your routine data on your device. No account, analytics, advertising, API key, or backend is required.

> The project is intentionally small: a static Progressive Web App built with browser APIs and testable JavaScript modules.

## What it does

- **Flexible habits:** start with a practical routine, then add, rename, or remove habits.
- **Daily progress:** see completed habits and a clear completion percentage.
- **Gentle consistency tracking:** a day qualifies when at least five habits are complete, or all habits when your list contains fewer than five. An unfinished current day does not immediately break an existing streak.
- **Recent history:** review the last seven days at a glance.
- **Portable data:** export and restore a versioned JSON backup.
- **Offline app shell:** the service worker caches the files required to open the app without a network connection.
- **Responsive and accessible UI:** semantic controls, keyboard support, visible focus, and layouts for small screens.

## Quick start

Requirements: Node.js 20 or newer for tests. No runtime dependencies or build tools are needed.

Run a local static server:

```bash
python -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000).

Service workers require HTTPS or localhost. Opening `index.html` directly with a `file://` URL is not a supported way to test offline behavior.

## Development and tests

Install no dependencies; the test suite uses Node's built-in test runner.

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

The core domain logic is in `core.js`, separate from browser rendering in `app.js`. Tests live in `tests/`. GitHub Actions runs the test suite for pushes to the main development branches and pull requests.

## Deploy

Dinchariya is a static site. Deploy the repository root to GitHub Pages, Vercel, Netlify, or any static host.

- Build command: none
- Output directory: repository root
- Entry point: `index.html`
- Required hosting: HTTPS for PWA installation and service workers

For a subpath deployment, preserve the relative asset paths and configure the host to serve the app's `index.html` for its route.

## Data and privacy

The app stores habit names and completion history in browser `localStorage`. Data is not synced between browsers or devices.

- The app does not intentionally send routine data to a remote server.
- Browser local storage is not encrypted by this app.
- Anyone with access to the same browser profile may be able to view or change its data.
- Clearing site data can permanently erase the history.
- Exported backups are readable JSON files. Keep them somewhere private.
- Importing a backup replaces the current local data after validation and confirmation.

Read [the privacy notes](docs/PRIVACY.md) before using the app for sensitive information.

## Project principles and roadmap

- [Product principles](docs/PRODUCT_PRINCIPLES.md)
- [Roadmap](docs/ROADMAP.md)
- [Changelog](CHANGELOG.md)

The roadmap is a set of possible directions, not a promise of delivery. Features that require accounts, analytics, advertising, or mandatory cloud storage are not part of the core product direction.

## Contributing

Bug reports, thoughtful feature proposals, documentation improvements, and code contributions are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md), and use the issue templates so reports include useful context.

## Community

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Bug reports and feature proposals should use the repository's issue templates.

## Security

Please do not publish vulnerabilities in public issues. See [SECURITY.md](SECURITY.md) for the reporting process.

## License

Dinchariya is released under the [MIT License](LICENSE).
