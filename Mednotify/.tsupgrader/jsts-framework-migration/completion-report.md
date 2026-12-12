# Migration incomplete

## Status

The Expo / React Native implementation is in place alongside the original Vite application. The migration is not cut over: the web commands and source remain available, and no installable Android or iOS binaries have been produced.

## Contract changes

| Contract | Source value | Target value | Final status | Approval status |
|---|---|---|---|---|
| Primary UI/runtime | Vite web SPA | Expo / React Native Android and iOS | Native bundles export; runtime/device validation remains outstanding | approved change |
| Accounts and schedule data | Browser-local accounts and reminders | Supabase Auth and Postgres with RLS | Implementation is present; live service validation is blocked on project configuration | approved change |
| Notifications | Foreground browser notifications | Scheduled native local notifications | Implementation bundles; delivery is unverified on devices | approved change |
| `dev`, `build`, and `preview` commands | Vite | Vite retained pending cutover | No command cutover performed | blocked |
| Existing browser data | Browser `localStorage` | No automatic import into Supabase | Existing browser data remains in place | approved change |

## Validation completed

- `npm ci`: passed.
- `npx tsc --noEmit`: passed for the Expo TypeScript project.
- `npm run lint`: passed.
- `npx expo install --check`: passed.
- `npm run native:export:all`: passed; Android and iOS bundles were generated.
- `npm run build`: passed for the retained Vite app.
- `npm audit`: passed with zero known vulnerabilities.
- Expo config declares only Android and iOS targets.

## Blockers before cutover

- The `typescript_validate_runtime` MCP tool is unavailable in this session. The source eval plan still describes the Vite application, and no target-compatible persisted standalone runtime-validation result could be produced.
- Live Supabase authentication and CRUD were not exercised. A project URL and publishable key, applied `supabase/schema.sql`, and allowed auth redirect URLs are required.
- Local notification permission and delivery were not verified on physical Android and iOS devices.
- Installable binaries require the user's Expo Application Services account and platform signing. The current `com.mednotify.mobile` identifiers are placeholders.
- The user must review the target behavior and explicitly approve cutover before the standard `dev`, `build`, and `preview` commands change or the Vite source/configuration is removed.

## Data and behavior notes

- Existing browser-local accounts and schedules are not automatically transferred to Supabase.
- Native reminders use local scheduled notifications on each device; live delivery behavior remains unverified.
- The app is for personal tracking only and is not medical advice.
