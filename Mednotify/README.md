# MedNotify

MedNotify is an Expo / React Native medicine reminder app for Android and iOS. Accounts and schedules are stored in Supabase; reminders are scheduled as local notifications on each device.

## Set up Supabase

1. Create a Supabase project.
2. In **Project Settings → API**, copy the project URL and publishable key.
3. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
4. For EAS preview builds, add the same two variables to the EAS `preview` environment; cloud builds do not read the local `.env`.
5. For a new database, run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor. For an existing MedNotify database, run [`supabase/migrations/20261212_medication_features.sql`](./supabase/migrations/20261212_medication_features.sql) to add notes, stock tracking, and dose history, then [`supabase/migrations/20261212_user_profiles_and_activity.sql`](./supabase/migrations/20261212_user_profiles_and_activity.sql) to add profiles and activity tracking, and [`supabase/migrations/20261212231913_daily_reminder_frequency.sql`](./supabase/migrations/20261212231913_daily_reminder_frequency.sql) to add daily reminder selection. Supabase Auth manages account credentials in its built-in `auth.users` table; these scripts enable per-user row-level security.
6. In Supabase Auth URL configuration, allow `mednotify://auth-callback` and `mednotify://reset-password` as redirect URLs for native password recovery.

Only the Supabase publishable key belongs in the app. Never use a service-role key in the mobile client. Keep row-level security enabled.

## Run on a phone

```powershell
npm ci
npm run native:start
```

Install Expo Go on a development phone and scan the QR code. Sign-up and schedule sync require the Supabase setup above. Each medicine can have a repeating daily phone alarm at its selected time; daily repeat is on by default and can be turned off per medicine. When the first daily medicine is saved, the app requests notification permission. Notifications run on the device while the app is closed; they are not calendar events or guaranteed system alarms. If permission is denied, enable notifications in the app's Settings or your phone settings.

The introduction is shown on the first launch of each installation and its completion is saved on the device. Android app-data backup is disabled so reinstalling the Android app starts with the introduction again; medicine schedules and accounts remain stored in Supabase.

## Timezone settings

Settings lets you choose from the IANA time zones supported by the runtime. The list uses `Intl.supportedValuesOf('timeZone')` when available, with maintained `@vvo/tzdb` names and country metadata (and its zone-name list when the runtime API is unavailable). `Intl.DateTimeFormat` validates zones and calculates date-specific offsets. The preference is saved to the signed-in account and shared by the browser and native app. Reminder times are stored relative to Manila and converted to preserve the same instant; daylight-saving offsets are calculated for the relevant date. Greetings and date-based tracking use the selected timezone. On Android, set the phone's system timezone to match the selected timezone so daily phone alarms arrive at the displayed time.

## Run the browser preview

The browser preview uses the same Supabase project and public environment variables as the native app:

```powershell
npm run dev
```

In Supabase Auth URL configuration, allow `http://localhost:5173` as a redirect URL for browser password recovery and email confirmation. The browser sign-in, sign-up, password recovery, and medicine schedule use Supabase Auth and the per-user `medication_reminders` table; they do not use local demo accounts. The browser preview repeats daily reminders while its tab stays open and browser notifications are allowed. If a selected daily reminder time has already passed today, its next occurrence is tomorrow; native phone notifications remain the background-capable option.

## Create installable builds

The app's Android/iOS JavaScript bundles can be checked locally with `npm run native:export:android` and `npm run native:export:ios`. To produce installable native binaries, sign in to Expo Application Services and run:

```powershell
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform ios --profile production
```

The Android preview profile produces an installable APK. iOS distribution requires Apple signing and is normally delivered through TestFlight or the App Store. Change the placeholder app identifiers in [`app.json`](./app.json) to identifiers you own before store publication.

## Data and safety

Passwords are handled only by Supabase Auth and must not be copied into a public table. `user_activity_log` records database changes to reminders, stock, and dose status; it does not record sign-ins or general screen interactions. Medicine reminders are for personal tracking only; follow the instructions from your healthcare provider.
