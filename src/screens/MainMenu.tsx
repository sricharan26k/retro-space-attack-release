import React from 'react';
import { useGameStore } from '../game/stores/GameStore';
import { AudioManager } from '../game/audio/AudioManager';

export default function MainMenu() {
  const { setScreen, bestScore, soundEnabled, setSoundEnabled, resetGameUI, hasPlayed } = useGameStore();

  const handlePlay = () => {
    AudioManager.play('menu_click');
    resetGameUI();
    setScreen('game');
  };

  return (
    <div className="absolute inset-0 flex flex-col items-center bg-black scanline-bg text-white z-50 overflow-hidden select-none">

      {/* Centre section grows to fill available space */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 w-full">

        {/* Title with pulsing multi-colour glow */}
        <div className="mb-16 text-center">
          <h1 className="text-4xl font-mono text-[#00ff44] title-glow-green mb-2 leading-tight">
            RETRO
          </h1>
          <h1 className="text-4xl font-mono text-[#ff0044] title-glow-red mb-2 leading-tight">
            SPACE
          </h1>
          <h1 className="text-4xl font-mono text-[#ffff00] title-glow-yellow leading-tight">
            ATTACK
          </h1>
        </div>

        <div className="flex flex-col gap-8 w-full max-w-xs items-center">

          {/* Bouncy PLAY button */}
          <button
            onClick={handlePlay}
            className="btn-bounce pixel-border border-white bg-black px-6 py-3 font-mono text-xl text-white hover:border-[#ffff00] hover:text-[#ffff00] active:scale-95 transition-colors"
          >
            {`>> PLAY <<`}
          </button>

          {/* Hi-score: only shown after the first game has been played */}
          {hasPlayed && (
            <div className="pixel-border border-white bg-black p-4 text-center font-mono w-full">
              <p className="text-white text-xs mb-2">HI-SCORE</p>
              <p className="text-2xl text-[#ffff00]">{bestScore.toString().padStart(6, '0')}</p>
            </div>
          )}

        </div>
      </div>

      {/* SFX toggle — below main buttons, clear of the ad zone */}
      <button
        onClick={() => { AudioManager.play('menu_click'); setSoundEnabled(!soundEnabled); }}
        className="mb-20 text-[10px] font-mono text-white hover:text-[#ffff00] py-2"
      >
        SFX: {soundEnabled ? 'ON' : 'OFF'}
      </button>

    </div>
  );
}
