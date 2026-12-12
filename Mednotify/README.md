# MedNotify

MedNotify is an Expo / React Native medicine reminder app for Android and iOS. Accounts and schedules are stored in Supabase; reminders are scheduled as local notifications on each device.

## Set up Supabase

1. Create a Supabase project.
2. In **Project Settings → API**, copy the project URL and publishable key.
3. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
4. For EAS preview builds, add the same two variables to the EAS `preview` environment; cloud builds do not read the local `.env`.
5. For a new database, run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor. For an existing MedNotify database, run [`supabase/migrations/20261212_medication_features.sql`](./supabase/migrations/20261212_medication_features.sql) to add notes, stock tracking, and dose history. The app uses `public.medication_reminders` and `public.medication_dose_logs`; Supabase Auth manages account records in its built-in `auth.users` table. Both scripts enable per-user row-level security.
6. In Supabase Auth URL configuration, allow `mednotify://auth-callback` and `mednotify://reset-password` as redirect URLs. Password reset requests from the native app use the `mednotify://reset-password` deep link; the web demo's reset screen opens that route in the installed app.

Only the Supabase publishable key belongs in the app. Never use a service-role key in the mobile client. Keep row-level security enabled.

## Run on a phone

```powershell
npm ci
npm run native:start
```

Install Expo Go on a development phone and scan the QR code. Sign-up and schedule sync require the Supabase setup above. Local notifications require permission on the phone.

## Create installable builds

The app's Android/iOS JavaScript bundles can be checked locally with `npm run native:export:android` and `npm run native:export:ios`. To produce installable native binaries, sign in to Expo Application Services and run:

```powershell
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform ios --profile production
```

The Android preview profile produces an installable APK. iOS distribution requires Apple signing and is normally delivered through TestFlight or the App Store. Change the placeholder app identifiers in [`app.json`](./app.json) to identifiers you own before store publication.

## Data and safety

Browser-local accounts and schedules are not automatically copied into a new Supabase account. Create an account in the mobile app and add the schedule there. Medicine reminders are for personal tracking only; follow the instructions from your healthcare provider.
