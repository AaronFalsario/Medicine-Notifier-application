# MedNotify

MedNotify is a mobile-first medicine reminder app built with Expo and React Native. It helps people organize daily medicine reminders, track doses, and keep notes and refill information close at hand.

## What it includes

- Sign-up, sign-in, and password recovery through Supabase Auth
- Personal medicine schedules with dosage, reminder time, and notes
- Daily local notifications, snoozing, and taken-dose tracking
- Weekly dose history, stock tracking, and refill controls
- A first-launch introduction that can be swiped through before signing in
- Android and iOS support through Expo

## Run the app

Open the app folder and start Expo:

```powershell
cd Mednotify
npm ci
npm run native:start
```

Configure Supabase using `Mednotify/.env.example` and apply the database schema before signing in or syncing schedules. See the [app setup guide](Mednotify/README.md) for database, deep-link, and build instructions.

Medicine reminders are for personal tracking only. Follow your healthcare provider’s instructions.
