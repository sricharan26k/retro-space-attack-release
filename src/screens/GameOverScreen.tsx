import React, { useEffect, useState } from 'react';
import { useGameStore } from '../game/stores/GameStore';
import { AudioManager } from '../game/audio/AudioManager';
import { AdManager } from '../game/ads/AdManager';

export default function GameOverScreen() {
  const { setScreen, score, bestScore, wave, resetGameUI } = useGameStore();
  const [isNewBest, setIsNewBest] = useState(false);
  const [blink, setBlink] = useState(true);

  useEffect(() => {
    if (score >= bestScore && score > 0) {
      setIsNewBest(true);
    }
    const int = setInterval(() => setBlink(b => !b), 500);
    return () => clearInterval(int);
  }, [score, bestScore]);

  // Show a full-screen interstitial ad every time the player reaches
  // Game Over. Fires once when this screen mounts.
  useEffect(() => {
    void AdManager.showInterstitialOnGameOver();
  }, []);

  return (
    <div className="absolute inset-0 bg-black z-50 flex flex-col items-center justify-center p-6 select-none scanline-bg">
      
      <div className="mb-12 text-center">
        <h2 className={`text-6xl font-mono text-[#ff0000] retro-glow-red leading-tight ${blink ? 'opacity-100' : 'opacity-0'}`}>
          GAME
        </h2>
        <h2 className={`text-6xl font-mono text-[#ff0000] retro-glow-red leading-tight ${blink ? 'opacity-100' : 'opacity-0'}`}>
          OVER
        </h2>
      </div>

      {isNewBest && blink && (
        <div className="text-[#ffff00] text-xs font-mono mb-2">*** NEW RECORD ***</div>
      )}

      <div className="w-full max-w-xs pixel-border border-white bg-black p-6 mb-12 flex flex-col gap-4 text-left font-mono">
        <div className="flex justify-between">
          <span className="text-white text-sm md:text-base">SCORE</span>
          <span className="text-[#ffff00] text-sm md:text-base">{score.toString().padStart(6, '0')}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white text-sm md:text-base">BEST</span>
          <span className={`text-sm md:text-base ${isNewBest ? 'text-[#00ff44]' : 'text-white'}`}>{bestScore.toString().padStart(6, '0')}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white text-sm md:text-base">WAVE</span>
          <span className="text-white text-sm md:text-base">{wave.toString().padStart(2, '0')}</span>
        </div>
      </div>

      <div className="flex flex-col gap-6 w-full max-w-xs items-center">
        <button 
          onClick={() => { AudioManager.play('menu_click'); resetGameUI(); setScreen('game'); }}
          className="pixel-border border-white bg-black text-white font-mono py-3 w-full text-xl hover:text-[#00ff44] hover:border-[#00ff44] active:scale-95 transition-all"
        >
          RETRY
        </button>
        
        <button 
          onClick={() => { AudioManager.play('menu_click'); setScreen('menu'); }}
          className="pixel-border border-white bg-black text-white font-mono py-3 w-full text-xl hover:text-[#ffff00] hover:border-[#ffff00] active:scale-95 transition-all"
        >
          MENU
        </button>
      </div>

    </div>
  );
}
