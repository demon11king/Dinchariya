# Product principles

These principles guide product and engineering decisions.

## 1. Local-first by default

Routine data belongs to the person using the app. The core experience must work without an account, server, API key, or network connection after the app shell is cached.

## 2. Privacy is a feature

Do not add analytics, advertising, behavioral tracking, remote fonts, or third-party scripts. Any future network-dependent capability must be opt-in, documented, and reviewed for data minimization.

## 3. Small and dependable

Prefer browser platform APIs and a small codebase over unnecessary frameworks or dependencies. The app should remain easy to self-host.

## 4. User-owned data

Users must be able to export and restore their data in a documented, versioned format. Import must validate untrusted files before replacing existing data.

## 5. Accessible and calm

Support keyboard navigation, visible focus, semantic controls, readable contrast, and small screens. Avoid guilt-based language, punitive streak mechanics, and manipulative notifications.

## 6. Honest product claims

Do not claim synchronization, encryption at rest, guaranteed backups, or complete offline support unless those capabilities are implemented and tested.
