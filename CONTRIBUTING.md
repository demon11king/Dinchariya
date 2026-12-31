# Contributing

Thanks for considering a contribution to Dinchariya.

## Before you start

- Search existing issues before opening a new one.
- For larger changes, open an issue first so the direction can be discussed.
- Keep the app lightweight and usable without a build step or external service.
- Read [the product principles](docs/PRODUCT_PRINCIPLES.md) before proposing network-dependent features.

## Development

Requirements: Node.js 20 or newer.

1. Fork the repository and create a focused branch.
2. Serve the project locally with `python -m http.server 8000`.
3. Open `http://localhost:8000`; service workers work on localhost.
4. Run `npm test` before submitting.
5. Follow the manual checks in [docs/TESTING.md](docs/TESTING.md) for changes that affect the UI, storage, or offline behavior.
6. Test on a narrow mobile viewport and a desktop viewport.

## Pull request expectations

- Keep changes focused and explain the user problem being solved.
- Include or update tests for domain logic and backup validation.
- Avoid adding analytics, trackers, external fonts, or third-party scripts without prior discussion.
- Do not commit personal habit data, backups, credentials, or other private information.
- Update the README or changelog when user-visible behavior or setup instructions change.
- Be clear about what you tested and what you could not test.

## Project direction

Dinchariya is local-first and privacy-respecting. New features should preserve offline use and user control of data. Sync, accounts, telemetry, and external services are not assumed to be acceptable additions; discuss the privacy and maintenance costs before proposing them.
