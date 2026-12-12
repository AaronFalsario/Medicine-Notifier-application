# Source Inventory

## Scope

- Repository root: `Medicine Notifier application`
- Package: `Mednotify`
- Source: React 19 + TypeScript + Vite web application
- Target: Expo / React Native for Android and iOS, replacing the web application
- User-selected data model: Supabase Auth + Postgres, with row-level security
- Official target guidance: [Expo create a project](https://docs.expo.dev/get-started/create-a-project/), [Expo Notifications](https://docs.expo.dev/versions/latest/sdk/notifications/), [Supabase Expo React Native quickstart](https://supabase.com/docs/guides/auth/quickstarts/with-expo-react-native-social-sign-in)

## Source structure and behavior

| Area | Source evidence | Inventory |
|---|---|---|
| Application entry | `src/main.tsx`, `index.html`, `vite.config.ts` | Vite browser entry and React DOM root |
| Main screen | `src/App.tsx`, 427 lines | One dashboard shell with three sections: Overview, History, Settings |
| Authentication | `src/log.tsx`, `src/pass.tsx` | Sign in, local account creation, and local password-reset simulation |
| Medicine schedule | `src/App.tsx` | Add custom or catalog medicine, dose and time; list, snooze, mark taken, undo, delete |
| Summary | `src/App.tsx` | Today's progress, next reminder, current schedule, and safety note |
| Persistence | `src/App.tsx` | Browser `localStorage`; data is device/browser-local |
| Notifications | `src/App.tsx` | Browser permission and 30-second foreground polling; help text says app must remain open |
| Styling/assets | `src/App.css`, `src/index.css`, `src/assets/hero.png`, `public/*` | DOM/CSS web layout, SVGs and image asset |
| Tests | `package.json` | No test script or test files found |

## Source baseline

- State: source app builds and lints successfully; the specialized runtime-validation MCP tool is not available in this session, so no tool-persisted standalone result could be captured.
- `npm --prefix .\\Mednotify run build`: passed (TypeScript + Vite production build).
- `npm --prefix .\\Mednotify run lint`: passed.
- `npm --prefix .\\Mednotify ls --depth=0`: installed top-level dependencies satisfy the current package declarations.
- The package lock uses registry-resolved packages; no Git, URL, file, or workspace dependency was identified.
- The first baseline command attempt ran from the repository parent, not the package, and failed because no root `package.json` exists. It was rerun from the package via `npm --prefix`; this was a command-directory error, not a source failure.
- No source test baseline exists.

## Contract changes

| Contract | Source value | Target value | Why required | Alternatives considered | Validation evidence | Approval status |
|---|---|---|---|---|---|---|
| Primary UI/runtime | Browser SPA via Vite/React DOM | Native Android/iOS app via Expo/React Native | User selected native mobile replacement | Keep web UI; keep both web and native | Android and iOS bundles exported successfully; app runtime still needs device validation | approved change |
| Account and schedule storage | Browser-local `localStorage`, local-only accounts | Supabase Auth and per-user Postgres records | User selected shared cloud accounts/data | Fresh local-only install; browser export/import | Client and RLS schema added; live auth/CRUD requires the user's Supabase project URL, publishable key, schema application, and redirect configuration | approved change |
| Notifications | Browser foreground polling, requires app open | Native local notifications scheduled on device | Browser notification APIs do not provide native app behavior | Keep foreground-only reminders | Expo bundle export passed; permission and delivery still require physical-device checks | approved change |
| Public development/build commands | `dev`, `build`, `preview` run Vite | To be switched to Expo only after target validation and cutover review | User selected replacement of web app | Keep Vite commands as aliases | Vite commands remain unchanged; cutover is blocked pending runtime validation and user review | blocked |
| Existing web data | Browser storage is isolated from installed app | No automatic browser-to-app data transfer | Separate native storage and selected cloud backend | Export/import from browser; shared cloud backend (selected) | Requires users to create/sign into Supabase accounts; pre-existing browser-only data cannot be uploaded without an export flow | approved change |
