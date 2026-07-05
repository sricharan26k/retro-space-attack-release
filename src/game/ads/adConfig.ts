/**
 * AdMob configuration.
 *
 * These are Google's OFFICIAL TEST ad unit IDs. They are safe to ship in a
 * debug/testing build and will only ever serve clearly-labeled test ads —
 * they will never earn real revenue.
 *
 * Before you publish a release build to the Play Store:
 *   1. Create an AdMob account at https://admob.google.com
 *   2. Add "Retro Space Attack" as an app (Android)
 *   3. Create a Banner ad unit and an Interstitial ad unit
 *   4. Replace the three IDs below with your real ones
 *   5. Replace the AdMob App ID in
 *      android/app/src/main/AndroidManifest.xml (com.google.android.gms.ads.APPLICATION_ID)
 *      with your real App ID (also from AdMob)
 *
 * Google requires real ad units to only be tested via registered test
 * devices (see AdManager.init) — never click your own live ads in
 * production, or AdMob may suspend your account.
 */

const USE_TEST_ADS = false;

// Flip this to true to fully disable all AdMob activity (init, banner,
// interstitial) — useful for isolating whether ads are contributing to a
// performance issue you're debugging. Every AdManager method becomes a
// silent no-op when this is on.
export const DEBUG_DISABLE_ADS = false;

export const AD_CONFIG = {
  bannerAdUnitId: USE_TEST_ADS
    ? "ca-app-pub-3940256099942544/6300978111" // Google test banner unit
    : "ca-app-pub-9380763468257656/2233389006",

  interstitialAdUnitId: USE_TEST_ADS
    ? "ca-app-pub-3940256099942544/1033173712" // Google test interstitial unit
    : "ca-app-pub-9380763468257656/9920307334",

  useTestAds: USE_TEST_ADS,
};
