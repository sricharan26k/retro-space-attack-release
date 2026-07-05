import { useEffect } from 'react';
import { StatusBar, Style } from '@capacitor/status-bar';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useGameStore, GameStoreProvider } from './game/stores/GameStore';
import { AdManager } from './game/ads/AdManager';
import MainMenu from './screens/MainMenu';
import GameScreen from './screens/GameScreen';
import PauseOverlay from './screens/PauseOverlay';
import GameOverScreen from './screens/GameOverScreen';

function AppContent() {
  const { screen, setScreen } = useGameStore();

  // Match the native status bar to the game's black/neon theme.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    void StatusBar.setStyle({ style: Style.Dark });
    void StatusBar.setBackgroundColor({ color: '#000000' });
  }, []);

  // Hardware back button: pause instead of quitting while playing, close
  // overlays back to the menu, and only exit the app from the main menu.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listenerPromise = CapApp.addListener('backButton', () => {
      if (screen === 'game') {
        setScreen('pause');
      } else if (screen === 'pause' || screen === 'gameover') {
        setScreen('menu');
      } else {
        void CapApp.exitApp();
      }
    });
    return () => {
      void listenerPromise.then(l => l.remove());
    };
  }, [screen, setScreen]);

  // Initialize AdMob once on app start (a no-op outside the native
  // Android app, so this is always safe in a browser too).
  useEffect(() => {
    void AdManager.init();
  }, []);

  // Show the bottom banner on Menu / Pause / Game Over, but hide it during
  // active gameplay — the canvas is a full-screen touch-drag control
  // surface (the ship follows your finger anywhere on screen), so a banner
  // sitting on top of it during play would eat into touch precision at the
  // bottom edge. Swap this for an unconditional showBanner() in a
  // useEffect with [] deps if you'd rather have it up at all times.
  useEffect(() => {
    if (screen === 'game') {
      void AdManager.hideBanner();
    } else {
      void AdManager.showBanner();
    }
  }, [screen]);

  return (
    <>
      {screen === 'menu' && <MainMenu />}
      {(screen === 'game' || screen === 'pause') && <GameScreen />}
      {screen === 'pause' && <PauseOverlay />}
      {screen === 'gameover' && <GameOverScreen />}
    </>
  );
}

export default function App() {
  return (
    <GameStoreProvider>
      <AppContent />
    </GameStoreProvider>
  );
}
