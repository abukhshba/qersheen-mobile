# قرشين (Qershen) — Mobile App

Expo SDK 58 · React Native 0.88 · TypeScript · TanStack Query (persisted) · React Hook Form + Zod · React Navigation 7.
Bundle / package ID: `com.abukhshba.qershen`. The app is Arabic-only and forced RTL.

## Install

```bash
cd mobile
npm install
cp .env.example .env
npm run typecheck
npx expo start          # press "a" for Android emulator, "i" for iOS simulator, or scan the QR with Expo Go
```

## Connecting to the local API

The API URL comes from `EXPO_PUBLIC_API_BASE_URL` in `.env`. Expo only inlines variables prefixed with `EXPO_PUBLIC_`. Restart `expo start` with `-c` after changing it.

| Where the app runs | Value |
|---|---|
| Android emulator | `http://10.0.2.2:8000/api/v1` (10.0.2.2 = your PC's localhost) |
| iOS simulator | `http://localhost:8000/api/v1` |
| Physical phone (Expo Go) | `http://<PC-LAN-IP>:8000/api/v1`, with the backend started as `php artisan serve --host=0.0.0.0 --port=8000`. Phone and PC must share Wi-Fi; allow port 8000 through Windows Firewall. Find the IP with `ipconfig`. |
| Laravel Herd | `http://backend.test/api/v1` works for simulators on the same machine. For a phone, use `herd share` or the LAN option above. |

Debug builds allow cleartext `http://` on Android. Production must use `https://`.

Log in with the owner account seeded by the backend (`QERSHEN_OWNER_*` in `backend/.env`), or register a new one.

## Project structure

```
App.tsx                     RTL enforcement + providers (SafeArea, persisted Query cache, Auth)
src/
  api/        client.ts (axios, token, envelope unwrap, ApiError) · endpoints.ts · types.ts
  config/     env.ts (API_BASE_URL)
  store/      auth.tsx (session) · outbox.ts (offline queue) · storage.ts (AsyncStorage)
  hooks/      queryClient.ts (online/focus wiring) · queries.ts (all queries/mutations) · useSync.ts (sync engine)
  navigation/ RootNavigator.tsx (auth stack ↔ tabs + modals) · types.ts
  screens/    auth/Login, auth/Register, Dashboard, Transactions, TransactionForm,
              Budgets, BudgetForm, Profile (accounts + subscription), AccountForm, Assistant (AI / paywall)
  components/ ui.tsx (design system) · TransactionRow · MonthSwitcher · SyncBanner
  utils/      money.ts (piasters ↔ "1,250.50 ج.م", Arabic-Indic digit input) · date.ts (Arabic dates) · upgrade.ts
```

## How offline works
- **Reads**: the TanStack Query cache is persisted to AsyncStorage for 7 days, so the dashboard, lists, accounts and categories open instantly and still work offline.
- **Writes**: transaction create, edit and delete always go to a local outbox keyed by `client_uuid`, so it feels instant. The sync engine flushes the outbox to `POST /transactions/sync` when the network comes back, when the app returns to the foreground, or right after a change. The server is idempotent, so retries are safe. Pending rows show "في انتظار المزامنة" and a banner shows the queue size.
- Accounts and budgets are edited online only.

## RTL
`I18nManager.forceRTL(true)` runs at startup, and `app.json` sets `extra.supportsRTL/forcesRTL` so native builds start in RTL. In Expo Go the app reloads itself once the first time it runs. Layouts use `start`/`end` and flex rows so they mirror correctly.

## Production builds (EAS)

```bash
npm i -g eas-cli
eas login
eas init                                  # links the project and writes the projectId into app.json
# set the production API URL in eas.json → build.production.env.EXPO_PUBLIC_API_BASE_URL
eas build -p android --profile preview    # installable APK for testing
eas build -p android --profile production # AAB for Google Play
eas build -p ios --profile production     # needs an Apple Developer account
eas submit -p android                     # or upload the AAB in Play Console
```

Before you publish:
- Replace the icon and splash assets in `assets/`.
- Wire `src/utils/upgrade.ts` to real billing. Use Google Play Billing / StoreKit for in-app digital subscriptions. Paymob, Fawry or wallets are an option for web checkout where store policy allows it. Mark users Pro on the backend (`subscriptions.plan = pro`).
- Optional hardening: move the auth token from AsyncStorage to `expo-secure-store`.
