# Retro Space Attack — Android build

> **This build is based on your latest game source (the "A3" export).**
> Only ads + Android packaging were added — no gameplay/engine files were
> modified. The only files touched outside of `android/` and the new
> `src/game/ads/` folder are `src/App.tsx` (ad init + banner) and
> `src/screens/GameOverScreen.tsx` (interstitial trigger) — both are pure
> additions, nothing gameplay-related was changed or removed.

This is your web game (React + Canvas, from the original Replit project)
packaged as a real Android app using [Capacitor](https://capacitorjs.com),
with AdMob wired in:

- A **bottom banner ad**, shown on the Menu, Pause, and Game Over screens
  (hidden during active play so it can't interfere with the full-screen
  touch-drag ship controls — see note in `src/App.tsx` if you'd rather have
  it up at all times).
- A **full-screen interstitial ad**, shown every time the player hits
  Game Over.

It currently ships with **Google's official test ad IDs**, so it's safe to
build and test right now — you'll see clearly-labeled "Test Ad" banners and
interstitials, and they earn no real revenue. Swapping in your own AdMob
IDs is one small step, covered below.

## What's changed from the original project

- Pulled the game out of the pnpm monorepo into a plain, standalone Vite
  project (`package.json` here has no `workspace:*` or `catalog:` references
  — it installs on its own with plain `npm install`).
- Removed the unused shadcn/Radix UI kit that shipped in the template but
  wasn't used anywhere in the actual game code — smaller, simpler project.
- Removed the PWA service worker (not needed inside a native app shell).
- Added the Capacitor Android project (`android/` — this is a real, complete
  Android Studio project, already `cap sync`'d with your built web assets).
- Added AdMob (`src/game/ads/`), a custom app icon + splash screen matching
  the game's black/neon look, dark status bar, and Android back-button
  handling (pauses instead of instantly quitting).
- Added GitHub Actions workflows so you can get an installable APK **without
  installing Android Studio** — see below.

## Fastest path to an installable APK (no Android Studio needed)

1. Push this whole folder to a new GitHub repository.
2. Go to the repo's **Actions** tab. The **"Build Debug APK"** workflow runs
   automatically on push (or click **Run workflow** to trigger it manually).
3. When it finishes (~3–5 min), open the run and download the
   `retro-space-attack-debug-apk` artifact — it's a zip containing
   `app-debug.apk`.
4. Transfer that `.apk` to your Android phone (email it to yourself, Google
   Drive, USB, etc.) and tap it to install. You may need to allow
   "install unknown apps" for whatever app you used to open it — Android
   will prompt you the first time.

That gives you a fully working, installable build of the game with test ads,
today, with zero local setup.

## Before you publish to the Play Store

### 1. Get your own AdMob IDs
Right now the app uses Google's shared test ad units. Real ones only take a
few minutes:
1. Create an account at https://admob.google.com
2. Add "Retro Space Attack" as a new app (platform: Android).
3. Create one **Banner** ad unit and one **Interstitial** ad unit.
4. Open `src/game/ads/adConfig.ts` and set `USE_TEST_ADS = false`, then fill
   in your real `bannerAdUnitId` and `interstitialAdUnitId`.
5. Open `android/app/src/main/AndroidManifest.xml` and replace the
   `com.google.android.gms.ads.APPLICATION_ID` value with your real AdMob
   **App ID** (also from the AdMob dashboard).
6. Re-run `npx vite build && npx cap sync android` (or just push — the CI
   workflow does this for you) before your next build.

### 2. Pick a permanent package ID
The app currently ships as `com.retrospaceattack.game`. This is a
**one-time, unchangeable** decision on the Play Store — once you publish
under an ID you can never change it for that listing. If you want something
different, change it now in:
- `android/app/build.gradle` (`applicationId` and `namespace`)
- `android/app/src/main/res/values/strings.xml` (`package_name`,
  `custom_url_scheme`)
- `capacitor.config.ts` (`appId`)
…then run `npx cap sync android` again.

### 3. Build a signed release bundle
The Play Store requires a `.aab` file signed with your own private key (not
the debug key used above). Full step-by-step instructions, including how to
generate the key without Android Studio, are in
**`android/RELEASE_SIGNING.md`**. Once your keystore is set up as GitHub
secrets, the **"Build Release AAB (Play Store)"** workflow produces a
Play-Store-ready `.aab` for you on demand.

### 4. Store listing assets
Two ready-to-use assets are in `store-assets/`:
- `icon_512x512.png` — the Play Console's high-res icon upload
- `feature_graphic_1024x500.png` — the Play Console's feature graphic

You'll still need at least 2 phone screenshots (easiest: install the debug
APK, play a bit, and use your phone's screenshot function) and a short
privacy policy page — required by Play Console once you declare ads/data
collection (a free one-pager hosted anywhere, e.g. a GitHub Pages link, is
enough for a simple ad-supported game with no accounts/personal data).

### 5. AdMob + Play Console linkage
When you create the app listing in Play Console, go to
**App content → Ads** and declare that your app shows ads (yes) — required
because you're using AdMob.

## Local development (optional)

If you do want to work on this locally at some point:

```bash
npm install
npm run dev          # runs the game in a browser at http://localhost:5173
                      # (ads are automatically no-ops outside the native app)

npm run build         # production web build → dist/
npm run cap:sync      # build + copy into the Android project
npm run cap:open      # opens android/ in Android Studio, if installed
```

## Project structure

```
src/game/         — the game engine, canvas rendering, entities (unchanged
                     from your original project)
src/screens/       — Menu / Game / Pause / Game Over React screens
src/game/ads/      — AdMob wiring (AdManager.ts, adConfig.ts)
android/           — full native Android Studio project (Capacitor)
android/RELEASE_SIGNING.md — how to sign a release build
store-assets/      — Play Store icon + feature graphic
.github/workflows/ — CI to build APK/AAB with no local Android setup
```
