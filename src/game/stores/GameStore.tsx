import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { AudioManager } from '../audio/AudioManager';

export type ScreenState = 'menu' | 'game' | 'pause' | 'gameover';

interface GameStateContextType {
  screen: ScreenState;
  setScreen: (screen: ScreenState) => void;
  score: number;
  setScore: (score: number) => void;
  wave: number;
  setWave: (wave: number) => void;
  hp: number;
  setHp: (hp: number) => void;
  weaponLevel: number;
  setWeaponLevel: (level: number) => void;
  combo: number;
  setCombo: (combo: number) => void;
  comboMultiplier: number;
  setComboMultiplier: (mult: number) => void;
  skin: number;
  setSkin: (skin: number) => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  bestScore: number;
  setBestScore: (score: number) => void;
  hasPlayed: boolean;
  resetGameUI: () => void;
}

const GameContext = createContext<GameStateContextType | undefined>(undefined);

export function GameStoreProvider({ children }: { children: ReactNode }) {
  const [screen, setScreen] = useState<ScreenState>('menu');
  const [score, setScore] = useState(0);
  const [wave, setWave] = useState(1);
  const [hp, setHp] = useState(100);
  const [weaponLevel, setWeaponLevel] = useState(1);
  const [combo, setCombo] = useState(0);
  const [comboMultiplier, setComboMultiplier] = useState(1);
  
  // Ship selection was removed — always use skin 0
  const [skin, setSkinState] = useState(0);
  const [soundEnabled, setSoundEnabledState] = useState(() => (localStorage.getItem('ab_sound') !== 'false'));
  const [bestScore, setBestScoreState] = useState(() => parseInt(localStorage.getItem('ab_best') || '0', 10));
  const [hasPlayed, setHasPlayed] = useState(() => localStorage.getItem('ab_played') === 'true');

  const setSkin = (s: number) => { setSkinState(s); localStorage.setItem('ab_skin', s.toString()); };
  const setSoundEnabled = (s: boolean) => { setSoundEnabledState(s); localStorage.setItem('ab_sound', s.toString()); };
  const setBestScore = (s: number) => { setBestScoreState(s); localStorage.setItem('ab_best', s.toString()); };

  const resetGameUI = () => {
    setScore(0);
    setWave(1);
    setHp(100);
    setWeaponLevel(1);
    setCombo(0);
    setComboMultiplier(1);
    if (!hasPlayed) {
      setHasPlayed(true);
      localStorage.setItem('ab_played', 'true');
    }
  };

  useEffect(() => {
    if (score > bestScore) {
      setBestScore(score);
    }
  }, [score, bestScore]);

  useEffect(() => {
    AudioManager.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    AudioManager.preload();
    const unlock = () => AudioManager.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    AudioManager.playMusic(screen === 'game' ? 'gameplay' : 'menu');
  }, [screen]);

  return (
    <GameContext.Provider
      value={{
        screen, setScreen,
        score, setScore,
        wave, setWave,
        hp, setHp,
        weaponLevel, setWeaponLevel,
        combo, setCombo,
        comboMultiplier, setComboMultiplier,
        skin, setSkin,
        soundEnabled, setSoundEnabled,
        bestScore, setBestScore,
        hasPlayed,
        resetGameUI,
      }}
    >
      {children}
    </GameContext.Provider>
  );
}

export function useGameStore() {
  const context = useContext(GameContext);
  if (!context) throw new Error('useGameStore must be used within GameStoreProvider');
  return context;
}
