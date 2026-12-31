# Privacy

Dinchariya is designed to run locally in your browser.

## What is stored

The app stores the habits you create and the completion history you record in browser `localStorage`. This data remains in the browser profile on the device where you use the app.

## What is not collected

The project does not include analytics, advertising, account registration, telemetry, or a server-side database. The app does not intentionally send routine data to a remote service.

## Important limitations

- Browser local storage is not encrypted by this app.
- Anyone with access to your browser profile may be able to view or change this data.
- Clearing site data can permanently erase your routine history.
- Exported JSON backups are readable files. Store them somewhere private.
- Importing a backup replaces the data currently stored in that browser.

## Service worker

The service worker caches the app shell for offline use. It does not cache or transmit habit records to a server.
