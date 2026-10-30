# Dinchariya Phase 1 — Implementation map and verification plan

## Product rules agreed
- Ayurveda and Custom profiles have separate routine progress/history.
- Scheduled activities use fixed local times. If unfinished after the end time/date, they become overdue; they are never silently moved.
- Save locally immediately. Cloud sync is best-effort and must not discard local changes when it fails.
- Do not build reminders until scheduling, authentication, and sync pass their tests.
- Work on `feature/profile-scheduling-foundation`; do not merge to `main` until release gates pass.

## Dependency map
1. **Profile model**: selected profile, editable routine definition, profile-specific history.
2. **Activity/task model**: stable IDs, optional date and paired start/end times, completion state, edit/delete state.
3. **Scheduling rules**: one shared status calculation for activity and task views; local timezone; fixed schedule; explicit overdue state.
4. **Persistence**: local-first writes, profile-scoped history keys, backup/import compatibility, safe cloud merge and tombstones for deletions.
5. **Authentication/sync**: account session, redirect handling, per-user row ownership, profile-scoped history, conflict handling, deletions.
6. **Dashboard**: derive completion percentages and chart from the active profile's history and active routine definition.
7. **Release gate**: syntax/static tests, logic tests, DB schema checks, deployed preview smoke tests on mobile/desktop, auth and sync end-to-end tests.

## Current inspection findings
- The app is a single `index.html` with inline JavaScript, localStorage, Supabase JS v2, and a service worker.
- Routine editing and adding use an accessible modal/form; browser `prompt()` is not used for routine editing.
- Habit history is stored by profile locally and cloud rows are scoped by authenticated user and profile.
- Cloud habit writes use `(user_id, profile, day)` as the conflict target. The live schema has been inspected; no schema migration was applied in the latest reliability pass.
- Task deletion uses local tombstones and sync propagates tombstones to matching cloud rows to reduce accidental resurrection; cross-device behavior remains unverified.
- Sync is manual and requires confirmation; it must preserve local state on network/permission errors.
- Signup and email confirmation are not yet end-to-end verified; redirect allowlist and password-security settings still need checking.
- A READY Vercel deployment only proves deployment completion, not browser-level behavior.

## Phase 1 implementation order
1. Keep the existing branch isolated from production.
2. Separate local history by profile and scope cloud history reads/writes by profile.
3. Replace prompt-based routine editing with a proper modal/form: create/edit/remove, time validation, cancel without mutation, keyboard and mobile usability.
4. Make local-first writes explicit and add robust deletion tombstones for tasks; sync deletions without resurrecting removed tasks.
5. Fix date/schedule edge cases and make the dashboard graph reflect the selected profile.
6. Verify authentication and cloud synchronization; fix only observed failures and report any configuration requiring owner action.
7. Deploy preview, run smoke tests, inspect responsive UI, and only then consider a PR/merge.

## Test plan and release gates
### Automated/static
- Compile the complete inline JavaScript.
- Check required DOM IDs, event listeners, and unique IDs.
- Validate schedule statuses: before start, at start, before end, at end, past date, future date, completed, flexible, invalid/incomplete time pairs.
- Verify profile switch saves current history and loads the other profile without overlap.
- Verify old `dinchariya-tracker-v1` history migrates to Custom without deleting the old key.
- Verify cloud query/upsert includes profile and uses `user_id,profile,day` conflict target.
- Validate JSON manifest and service-worker cache version.

### Manual/browser
- Fresh install: onboarding opens once, each profile choice loads correct routine/history.
- Returning install: no onboarding interruption; prior Custom history remains intact.
- Switch profiles repeatedly, check off activities in both, refresh, and confirm each history is preserved independently.
- Add/edit/remove a routine activity; cancel a form; try blank title, invalid time, one-sided time, and end-before-start.
- Test today, past date, future date, and returning to today; verify no date drift at midnight.
- Add/edit/complete/delete tasks, including scheduled and flexible tasks; refresh and verify persistence.
- Test graph and layout at narrow mobile width and desktop width; check keyboard focus and empty states.
- Signup, confirmation link, sign-in, sign-out, expired session, failed network, sync cancel, sync retry, and account isolation.
- Confirm deletion on one device is not resurrected by another device after sync.

## Release gate
Do not merge to `main` until profile isolation, local persistence, task deletion sync, auth, cloud sync, and mobile/desktop smoke tests have evidence of passing. If browser testing cannot be run in this environment, label those checks **unverified** and request a real-device test rather than claiming success.


## Implementation update — 2026-10-29 (Supabase intentionally deferred)
- Replaced browser-prompt routine editing with an accessible modal for selecting, editing, adding, and removing activities. It supports Escape/outside-click dismissal, explicit cancel, required names, paired time fields, and end-after-start validation.
- Kept the profile controls consistent after first-run onboarding; the Ayurveda restore control now appears immediately when that profile is selected.
- Expanded JSON backups to include both profile histories, both routine definitions, active profile metadata, and tasks. Older history/tasks backups remain importable.
- Routine save flows now stop and surface an error when local persistence fails instead of claiming the edit was saved. Import remains compatible with older exports containing only `history` and `tasks`; it merges profile history by date and tasks by ID, and restores routine definitions when present.
- Bumped the service-worker cache to `dinchariya-v21` so installed clients fetch the updated app shell.
- Re-ran static checks after the changes: inline JavaScript compiles, HTML IDs are unique, manifest JSON parses, prompt-based routine editor is absent, backup schema and legacy import paths exist, profile-scoped history remains in place, and seven deterministic schedule-status cases pass. Final static pass: 10/10 checks, 7/7 schedule cases.
- Not tested in a real browser/device: actual modal interactions, responsive visual layout, export-download/import round trip, PWA cache update behavior, and account/auth/cloud behavior. Supabase work is explicitly deferred per the current instruction. The Vercel deployment-list check was blocked by team-scope authorization; no production merge or deployment is claimed here.


## Reliability hardening update — 2026-10-29
- Habit completion saves now report success/failure; on a storage write failure, the visible state is restored from the last persisted history rather than implying the change stuck.
- Task saves keep a snapshot of the last persisted task list and restore it if localStorage writes fail.
- Profile/routine settings writes attempt to restore previous settings if a write fails; routine edit/delete changes revert in memory when persistence fails. Profile switching and first-run profile selection now check the settings-save result.
- Backup imports reject files larger than 5 MB and validate dates, history values, routine IDs/time intervals, task fields, and reasonable item-count limits before mutating data.
- Backup import snapshots affected localStorage keys and in-memory state, then attempts rollback if any persistence step fails. Import now checks task, routine, and history save results.
- Validation run after these changes: complete inline JavaScript syntax compilation passed; no duplicate HTML IDs; 10/10 targeted backup-validation cases passed (valid and invalid dates, invalid habit values, oversized history, invalid schedule intervals, duplicate routine IDs, and task validation).
- At that stage, account-local storage and tombstones were still open; subsequent updates below supersede that status. Real browser/device testing and end-to-end auth/sync testing remain release gates.


## Account-local storage isolation — 2026-10-29
- Added a storage-key abstraction for app-owned localStorage values. Guest mode keeps the existing legacy keys; signed-in app data is namespaced by the authenticated Supabase user ID. Supabase's own auth storage remains untouched.
- On account/session changes, the app switches to that scope and reloads the selected profile, history, routine definitions, tasks, and dashboard. Signing out returns to guest-mode data; switching between two accounts selects different keys.
- Guest data is intentionally not copied or uploaded to an account automatically, preventing a shared-device guest task list from silently syncing into the next account. The cloud status text now explains that guest and account-local data remain separate.
- Static checks: inline JavaScript syntax passes; no duplicate HTML IDs; the account scope is activated through auth UI updates; storage access is routed through the scoped wrappers; three targeted key-separation checks pass.
- Compatibility note: pre-existing guest data remains under the old keys and is available in guest mode (sign out to return to it). It is not automatically imported into an account. A deliberate, reviewed import/migration flow should be added if the user wants to transfer that data.
- Still unverified: real browser testing of session transitions, same-device multi-account switching, and sync behavior. Cloud deletion tombstones and habit conflict resolution were still deferred at that stage; subsequent updates below supersede that status.

## Failed backup-import rollback rendering — 2026-10-29
- Fixed a rollback gap: when an import changed in-memory profile/task/history state and a later persistence step failed, the catch path restored memory but could leave the screen showing the partially imported state.
- Rollback now restores the profile selector, profile guidance text, routine action visibility/labels, and redraws habits, weekly progress, tasks, and the compass from restored in-memory state.
- Service-worker cache bumped to v22 so installed clients can receive the updated page.
- Source-level checks confirm the rollback UI restoration is present, all app-owned storage access still goes through scoped wrappers, and manifest.json parses. These checks do not replace browser tests; forced-storage-failure import rollback remains unverified in a real browser.

## Ayurveda routine storage-failure rollback — 2026-10-29
- Hardened edit/delete of the Ayurveda routine: if local storage rejects a write, the in-memory routine now rolls back to its prior version instead of leaving unsaved edits visible.
- Hardened Restore Ayurveda Template: the routine is reverted only when removing the saved override succeeds; on failure it restores the prior in-memory version and attempts to preserve the previous saved override.
- Service-worker cache bumped to v24. Source-level syntax and behavior checks are required; actual quota/security exceptions still need browser testing.


## Routine settings storage-read guards — 2026-10-29
- `saveProfileState()` now catches failures while reading the previous profile/routine snapshot before attempting writes. A read failure reports an error and returns `false` without mutating saved settings.
- Restoring the Ayurveda template now catches a storage-read failure before changing the in-memory routine, avoiding an uncaught exception and leaving the current routine untouched.
- Service-worker cache advanced to `dinchariya-v25` so clients refresh the updated app shell.
- Verified at source level only; browser storage-failure injection and end-to-end profile switching still require browser testing.


## Account-switch storage failure isolation — 2026-10-29
- `activateLocalAccount()` now catches local-storage read failures during account changes and clears in-memory profile/history/routine/task state before rendering, rather than risking display of the previous account’s data.
- User-visible error feedback asks for storage access recovery and reload. No local data is deleted by this guard; only in-memory state is reset on the failed switch.
- Service-worker cache advanced to `dinchariya-v26`.
- Source-level checks only; account switching and storage denial still require browser-level verification.


## Daily reset save feedback — 2026-10-29
- Reset Today now reports success only when the local persistence call succeeds. If persistence fails, the previous day checklist is restored in memory and the dashboard/weekly graph/next-step guidance are refreshed.
- Service-worker cache advanced to `dinchariya-v27`.
- Static source checks only; quota/denied-storage behavior still needs browser testing.


## Task persistence feedback — 2026-10-29
- Task add/edit now resets the form and reports success only when `saveTasks()` succeeds. On a failed write, the persisted task snapshot is restored and the form remains available for retry.
- Task deletion now reports success only after persistence succeeds, and only then resets an editor for the deleted task.
- Service-worker cache advanced to `dinchariya-v28`.
- Static source checks only; storage-failure behavior still needs browser testing.


## Backup task validation — 2026-10-29
- Backup imports now reject duplicate task IDs, malformed task time fields, incomplete start/end pairs, invalid time ranges, scheduled tasks without a date, and nonnumeric task timestamps before applying changes.
- Service-worker cache advanced to `dinchariya-v29`.
- Static validation only; import/export round-trip and forced storage-failure rollback still require browser testing.


## Backup export and rollback safety — 2026-10-29
- Export now reads both persisted profile histories strictly and aborts with a user-facing message if device storage cannot be read or stored history is malformed, rather than silently exporting empty history.
- Import rollback now tracks failures while restoring prior storage keys and reports when rollback may be incomplete instead of claiming no partial changes were kept.
- Service-worker cache advanced to `dinchariya-v30`.
- Static syntax and source checks only; browser-based export/import and storage-failure tests remain outstanding.


## Auth-session local data switching — 2026-10-29
- Initial session resolution and auth state-change events now call `activateLocalAccount()` so guest/account storage scopes switch when the session changes.
- Session lookup errors fail back to guest-mode local data; stale `getSession()` results are ignored if an auth event has already occurred.
- This is a source-level fix. Real sign-in/sign-out, account A → account B, and browser storage-failure isolation checks remain unverified.
- Service-worker cache advanced to `dinchariya-v31`.


## Strict account data loading — 2026-10-29
- Account switching now uses strict loaders for profile history, custom routines, Ayurveda routine overrides, and tasks. Malformed JSON, invalid top-level shapes, or storage read failures throw into the existing fail-closed account-switch handler instead of being silently converted to empty data.
- Normal task loading retains its tolerant behavior outside account switching; strict mode is enabled only while activating a new account scope.
- Service-worker cache advanced to `dinchariya-v38`.
- Static checks only; real browser account A/B switching and malformed-storage tests remain outstanding.


## Follow-up reliability fix (v33)

- Habit-save failures now attempt a strict read of the persisted history before restoring it. If that read also fails, the app preserves the current in-memory history and clearly warns that the change may not be saved instead of silently replacing progress with an empty object.
- Service-worker cache version: dinchariya-v38.
- Validation remains static; browser/account lifecycle and storage-failure scenarios still require manual or automated browser testing.


## Profile-switch safety follow-up (v35)

- Normal profile switching and first-run profile selection now load the destination profile history strictly before changing the active profile. If the saved history is unreadable or malformed, the app keeps the current profile and its in-memory progress instead of silently treating the destination as empty.
- If profile settings cannot be persisted after switching, the previous profile and its in-memory history are restored.
- Service-worker cache version: dinchariya-v38.
- Static syntax and structural checks only; manual browser testing remains outstanding.


## Latest persistence hardening (v35)
- Backup import now reads existing profile histories strictly before merging. Corrupt or unreadable stored history aborts the import instead of being treated as empty and overwritten; the existing import rollback path handles the failure.
- The service-worker cache is `dinchariya-v38` so clients fetch the updated import logic.
- Static source checks are not a substitute for browser tests. Backup round-trip, storage-denial rollback, account switching, and startup recovery remain release gates.


## Persistence and sync correctness follow-up (v36)
- Cloud habit merge now preserves an explicit local `false` value instead of OR-ing it with a stale remote `true`; remote values are used only when the local habit key is absent.
- Startup now flags malformed custom routine data, and account-load failures clear the active scope marker so a subsequent auth event can retry loading rather than being ignored as the same scope.
- Supabase schema inspection confirmed `dinchariya_tasks.deleted_at` already exists. Task deletion tombstones remain a sync correctness item; no schema migration was applied in this pass.


## Task deletion sync hardening (v37)
- Local task deletion writes an account-scoped tombstone before removing the task. If the tombstone cannot be stored, deletion is cancelled; if task persistence fails, the marker is rolled back best-effort.
- Backups now export/import deletion markers (version 4) and include the marker store in rollback snapshots. Imported tombstones filter matching active tasks.
- Manual cloud sync reads deleted rows, carries tombstones across devices, excludes tombstoned IDs from active task merges, and marks matching existing cloud rows as deleted. No database migration was needed: `public.dinchariya_tasks.deleted_at` already exists and the current table policies allow each authenticated user to update only their own rows.
- Remaining caveat: cloud sync is not transactional across habit and task writes. If one remote write succeeds and a later write fails, a retry may be needed; browser-level end-to-end tests are still required.


## Sync failure recovery (v38)
- Manual sync now snapshots the active profile history, local task list, and deletion markers before attempting cloud operations. If any later step fails, it attempts to restore those local storage values and resets the in-memory task snapshot before showing an honest recovery message.
- Cloud writes still cannot be rolled back atomically from the browser; if one remote write succeeds and another fails, retrying sync is the reconciliation path. Browser end-to-end tests remain outstanding.


## Tombstone upsert correction (v39)
- Task deletion sync now constructs the tombstone upsert with the authenticated `user_id` and the task columns required by the table instead of spreading a selected row that omitted `user_id`. This avoids a likely insert/upsert constraint failure when propagating deletion markers.
- This is a static code correction; the actual Supabase request still requires browser/account end-to-end verification.


## Scheduled-task sync preservation (v40)
- Cloud task deserialization now retains `start_time` and `end_time` as local `startTime` and `endTime`. Previously, syncing a cloud-only scheduled task could drop its times from the local representation and write null times back to the cloud on the same sync.
- Static syntax checks pass; real cross-device sync still needs browser verification.


## Current release status — 2026-10-29
- Current working branch: `feature/profile-scheduling-foundation`. PR #1 targets `main`; it remains open and has not been merged. Production has not been changed by this PR.
- The latest branch revision covered by PR #1 is `32db40a4bfb29f19a90e7f839ddda397b752a391`. It includes account-scoped local storage, strict account/profile loading, local persistence rollback, backup validation, task-deletion tombstones, habit conflict handling, and preservation of scheduled task times during cloud conversion.
- Service-worker cache version in the current app is `dinchariya-v40`. Older v21–v38 entries above are historical progress notes, not the current cache version.
- Automated regression checks now run in GitHub Actions. They compile the inline JavaScript, check unique HTML IDs and core source guards, execute the actual habit-merge helper against explicit local `false`/`true` values, execute the cloud-task mapper to verify start/end times survive, and exercise schedule status boundaries (upcoming, in progress, overdue, flexible, completed), and validate backup dates, duplicate task/routine IDs, invalid scheduled-task/routine intervals, task-to-cloud encoding (owner and scheduled times), and sync identity guards around asynchronous reads/writes. Latest passing regression run for commit `55293a6ec346f77cad98b01c96a58d249875469a` passed. The sync path now also captures the initiating account/profile and aborts if they change while a request is in flight; rollback is limited to the same account/profile so a late failure cannot overwrite the newly selected account's local state. These tests do not replace browser or real-cloud end-to-end verification.
- The latest Vercel check failed because the account hit the free-tier daily deployment limit (`api-deployments-free-per-day`), not because a build failure was reported. A previous preview is READY but points to older commit `096329264f935c859af4ff744ccc5f05db1e737c`; it is not a verification of the current PR head.
- Current release blockers: fresh preview deployment of the latest head; real browser/mobile/desktop smoke tests; account A/B/guest isolation; backup export/import round-trip; sign-in/sign-out and session expiry; and cross-device sync/deletion reconciliation. Keep the PR unmerged until these are tested or explicitly accepted as remaining risk.
- Next work: secure an authorized Vercel development/preview deployment, add repeatable automated regression checks for core schedule/persistence/merge logic, then run the available smoke checks and document evidence. Do not label unavailable browser tests as passed.
