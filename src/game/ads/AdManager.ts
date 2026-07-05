import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  BannerAdSize,
  BannerAdPosition,
  InterstitialAdPluginEvents,
  type AdMobError,
} from '@capacitor-community/admob';
import { AD_CONFIG, DEBUG_DISABLE_ADS } from './adConfig';

/**
 * Thin wrapper around the AdMob plugin:
 *  - a persistent bottom banner shown while the app is open
 *  - a full-screen interstitial shown on every Game Over
 *
 * All calls are no-ops when not running inside the native Android app
 * (e.g. `npm run dev` in a browser), so the game is always safe to work on
 * without a device connected.
 */
class AdManagerImpl {
  private initialized = false;
  private interstitialReady = false;
  private preparingInterstitial = false;
  private bannerVisible = false;

  private get isNative() {
    return !DEBUG_DISABLE_ADS && Capacitor.isNativePlatform();
  }

  async init() {
    if (!this.isNative || this.initialized) return;
    this.initialized = true;

    try {
      await AdMob.initialize({
        // Ad content should stay general-audience for a casual arcade game.
        initializeForTesting: AD_CONFIG.useTestAds,
      });

      AdMob.addListener(InterstitialAdPluginEvents.Loaded, () => {
        this.interstitialReady = true;
        this.preparingInterstitial = false;
      });
      AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, (_error: AdMobError) => {
        this.interstitialReady = false;
        this.preparingInterstitial = false;
      });
      AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
        this.interstitialReady = false;
        // Immediately start loading the next one so it's ready for the
        // next Game Over screen.
        void this.prepareInterstitial();
      });
      AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => {
        this.interstitialReady = false;
        void this.prepareInterstitial();
      });

      await this.prepareInterstitial();
    } catch (err) {
      console.warn('[AdManager] init failed', err);
    }
  }

  private async prepareInterstitial() {
    if (!this.isNative || this.preparingInterstitial || this.interstitialReady) return;
    this.preparingInterstitial = true;
    try {
      await AdMob.prepareInterstitial({
        adId: AD_CONFIG.interstitialAdUnitId,
      });
    } catch (err) {
      this.preparingInterstitial = false;
      console.warn('[AdManager] prepareInterstitial failed', err);
    }
  }

  /** Call once, on app start. Shows the persistent bottom banner. */
  async showBanner() {
    if (!this.isNative || this.bannerVisible) return;
    try {
      await AdMob.showBanner({
        adId: AD_CONFIG.bannerAdUnitId,
        adSize: BannerAdSize.ADAPTIVE_BANNER,
        position: BannerAdPosition.BOTTOM_CENTER,
        margin: 0,
      });
      this.bannerVisible = true;
    } catch (err) {
      console.warn('[AdManager] showBanner failed', err);
    }
  }

  async hideBanner() {
    if (!this.isNative || !this.bannerVisible) return;
    try {
      await AdMob.hideBanner();
      this.bannerVisible = false;
    } catch (err) {
      console.warn('[AdManager] hideBanner failed', err);
    }
  }

  /**
   * Shows the full-screen interstitial if one is loaded and ready.
   * Called on every Game Over. If an ad isn't ready in time (e.g. no
   * network yet), it fails silently so the player is never blocked —
   * a new one is queued up for next time.
   */
  async showInterstitialOnGameOver() {
    if (!this.isNative) return;
    if (!this.interstitialReady) {
      void this.prepareInterstitial();
      return;
    }
    try {
      await AdMob.showInterstitial();
    } catch (err) {
      console.warn('[AdManager] showInterstitial failed', err);
      void this.prepareInterstitial();
    }
  }
}

export const AdManager = new AdManagerImpl();
