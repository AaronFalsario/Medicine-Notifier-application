# Migration Plan

Source: `Mednotify/src` React/Vite web application  
Target: `Mednotify` Expo/React Native app (same package)

| ID | Work item | Source evidence | Target design | Dependencies | Validation | Status |
|---|---|---|---|---|---|---|
| 1 | Establish source baseline and inventory | `package.json`, `src/*`, Vite config | Record source structure and known-good build/lint | None | Source build and lint; specialized validation runner unavailable | done |
| 2 | Add Expo native foundation | `src/main.tsx`, `vite.config.ts`, package scripts | Expo entry, app config, TypeScript/Metro support and Android/iOS scripts alongside Vite | 1 | `npm ci`, Expo config, SDK compatibility, and Android+iOS exports passed | done |
| 3 | Configure Supabase client and schema | Browser-local account/reminder state in `src/App.tsx` | Supabase Auth, AsyncStorage session persistence, reminders table, owner-only RLS policies, env example | 2 | TypeScript and schema review passed; live DB check blocked until project configuration and schema are supplied | partial |
| 4 | Migrate authentication flows | `src/log.tsx`, `src/pass.tsx`, handlers in `src/App.tsx` | Native sign-in/sign-up, email recovery and password update through Supabase | 3 | Native bundles and TypeScript passed; end-to-end auth is blocked without a configured Supabase project | partial |
| 5 | Migrate overview, history, settings and medicine management | `src/App.tsx`, 3 dashboard sections and add form | Native screens/forms and Supabase CRUD | 3 | Native bundles and TypeScript passed; live CRUD is blocked without a configured Supabase project | partial |
| 6 | Migrate notifications | Foreground browser polling in `src/App.tsx` | Expo local notification permission and daily/snoozed schedules | 2, 5 | Native bundle export passed; permission, scheduling, and delivery need physical-device verification | partial |
| 7 | Validate target and review cutover | Vite scripts and web source | Expo development, platform bundle export, report gaps and exact build commands | 2–6 | `npm ci`, TypeScript, lint, Expo SDK compatibility, Android+iOS exports, Vite build, and npm audit passed; runtime-validation MCP unavailable, and live Supabase/device checks remain blocked | partial |
| 8 | Cut over and remove web runner | Vite config, web entry, CSS and dependencies | Expo owns normal app scripts; remove Vite-only source/config/dependencies only after approval | 7 | Clean `npm ci`, Expo start/export, lint/type checks | blocked |

## Contract changes

| Contract | Source value | Target value | Why required | Alternatives considered | Validation evidence | Approval status |
|---|---|---|---|---|---|---|
| Primary UI/runtime | Vite web SPA | Expo / React Native Android and iOS | User asked to replace the web app with a downloadable mobile app | Keep Vite; dual web/mobile package | Android and iOS JS bundles exported; native runtime not yet exercised on devices | approved change |
| Accounts and data | Browser-local fake accounts and reminders | Supabase Auth + Postgres with RLS | User selected shared cloud accounts/data and Supabase | Fresh local device data; export/import | Client/schema and type checks passed; live project configuration is still needed | approved change |
| Notifications | Browser polling while app is open | Native local notifications | Native platform notification API is needed | Foreground-only notice | Expo exports passed; physical-device behavior remains unverified | approved change |
| `dev` / `build` / `preview` commands | Vite web development/build/preview | Expo development and native build/export commands | Cutover makes the native app the product | Keep old web commands | Vite commands remain; do not switch until validation and user review | blocked |
| Browser-local data | Existing browser `localStorage` | Supabase account data after sign-in; no automatic migration | Native app cannot read browser storage; selected cloud backend | Export/import or fresh local-only install | No automated migration implemented; existing records remain in the browser until separately exported | approved change |
