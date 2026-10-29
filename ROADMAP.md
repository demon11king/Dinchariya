# Dinchariya — Secure Cloud Sync Roadmap

Goal: sync habits and tasks across the user's devices without losing existing local data or exposing one user's records to another.

## Proposed architecture
- Frontend: keep the current lightweight web app and its localStorage cache/offline behavior.
- Authentication + database: Supabase Auth + Postgres with Row Level Security (RLS).
- Browser access: only use the Supabase publishable/anon key in the browser, and only with RLS enforced. Never put a service-role key, database password, or other secret in frontend code.
- Sync model: authenticated user-scoped records, explicit sync status, retryable operations, and local data preserved when offline.
- Do not enable cloud sync until a Supabase project is configured, policies are tested, and migration/restore paths pass.

## Phase 0 — Protect the current app
- [ ] Keep the current habit and task localStorage keys backward-compatible.
- [x] Add a visible sync/backup status area without implying cloud sync is active.
- [ ] Ensure export includes habits and tasks and import accepts old habit-only backups.
- [ ] Add a clear error state for malformed backup files; never overwrite local data after a failed import.
- [ ] Test install/offline behavior and fresh-version activation on mobile.

Acceptance: existing users retain their data; old exports still import; app remains usable offline.

## Phase 1 — Define the data model
- [ ] Document the current habit-history and task shapes from the existing app.
- [ ] Add stable record IDs and timestamps for cloud records.
- [ ] Decide conflict rules: newest valid update wins for a record; deletions use tombstones so deleted items do not reappear.
- [ ] Define a schema version and migration path for future changes.
- [ ] Write migration tests for empty data, existing local data, old backup files, and malformed input.

Acceptance: migration is repeatable, versioned, and does not silently discard local records.

## Phase 2 — Configure authentication and database
- [x] Create/access a Supabase project; email/password sign-in UI is implemented. Confirm production URL/redirect settings before user testing.
- [x] Create user-owned tables for habit history and tasks with user_id, stable IDs, timestamps, and schema version.
- [x] Enable RLS on both Dinchariya tables.
- [x] Add SELECT/INSERT/UPDATE/DELETE policies that restrict each row to auth.uid() = user_id.
- [x] Add indexes for user_id and frequently queried dates/IDs.
- [ ] Keep service-role credentials exclusively in server-side secrets; do not commit secrets to GitHub.

Acceptance: user A cannot read, change, or delete user B's data, even by manually calling the API.

## Phase 3 — Implement cautious sync
- [x] Add sign-in, sign-out, and account state UI.
- [ ] Keep local data as the offline cache; never block habit/task entry because the network is down.
- [x] Add first-sync preview that shows local/cloud record counts and asks before merging.
- [ ] Implement bounded retries; manual upload/download merge and loading/success/error states are in place but still need end-to-end testing.
- [ ] Prevent duplicate records with stable IDs and database uniqueness constraints.
- [ ] Handle offline edits and deletions safely; use tombstones or a sync queue.
- [ ] Add manual Sync now and last-successful-sync time.
- [ ] Avoid logging tokens, passwords, or private task contents.

Acceptance: offline changes sync after reconnect; repeat sync is idempotent; conflicts and failures are visible; no silent data loss.

## Phase 4 — Security and reliability tests
- [ ] Test unauthenticated access is denied (RLS policies are configured; runtime verification remains).
- [ ] Test user A cannot access user B's rows (read/write/delete).
- [ ] Test expired sessions and sign-out behavior.
- [ ] Test duplicate/replayed requests and concurrent edits.
- [ ] Test network failure during upload and download.
- [ ] Test local data survives login, logout, failed sync, and restore.
- [ ] Test schema migration against a copy of a real export.
- [ ] Run JavaScript lint/syntax checks and browser smoke tests.

Acceptance: security checks pass; failures are recoverable; backups remain available.

## Phase 5 — Release safely
- [ ] Deploy to a preview environment first.
- [ ] Test on Android Chrome and installed PWA, including offline mode.
- [ ] Enable production sync only after RLS and recovery tests pass.
- [ ] Keep export/import available as a user-controlled recovery path.
- [ ] Add a short privacy note explaining what is stored locally versus in the cloud.
- [ ] Document rollback steps and how to disable cloud sync without deleting local data.

Acceptance: production can be rolled back; users can export their data; disabling sync does not erase local records.

## Immediate next tasks
1. [ ] Inspect and document the current habit/task object shapes.
2. [ ] Add a schema-versioned local data migration layer without changing existing storage keys.
3. [ ] Add automated validation tests for backup import/export and migration.
4. [x] Configure the Supabase database tables and RLS; verify Auth URL settings and account confirmation behavior before end-to-end testing.
5. [ ] Test RLS policies and frontend sign-in/sync end-to-end; fix any failures before relying on cloud backups.
