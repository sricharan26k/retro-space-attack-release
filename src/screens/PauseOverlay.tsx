import React, { useEffect, useState } from 'react';
import { useGameStore } from '../game/stores/GameStore';
import { AudioManager } from '../game/audio/AudioManager';

export default function PauseOverlay() {
  const { setScreen, soundEnabled, setSoundEnabled } = useGameStore();
  const [blink, setBlink] = useState(true);

  useEffect(() => {
    const int = setInterval(() => setBlink(b => !b), 500);
    return () => clearInterval(int);
  }, []);

  return (
    <div className="absolute inset-0 bg-black/85 z-50 flex flex-col items-center justify-center p-6 select-none scanline-bg">
      
      <h2 className="text-4xl font-mono text-white mb-16 text-center">
        - PAUSED -
      </h2>

      <div className="flex flex-col gap-6 w-full max-w-xs items-center">
        <button 
          onClick={() => { AudioManager.play('menu_click'); setScreen('game'); }}
          className="pixel-border border-white bg-black text-white font-mono py-3 w-full text-xl hover:text-[#00ff44] hover:border-[#00ff44] active:scale-95 transition-all"
        >
          RESUME
        </button>
        
        <button 
          onClick={() => { AudioManager.play('menu_click'); setSoundEnabled(!soundEnabled); }}
          className="pixel-border border-white bg-black text-white font-mono py-3 w-full text-xl hover:text-[#ffff00] hover:border-[#ffff00] active:scale-95 transition-all"
        >
          SFX: {soundEnabled ? 'ON' : 'OFF'}
        </button>

        <button 
          onClick={() => { AudioManager.play('menu_click'); setScreen('menu'); }}
          className="pixel-border border-white bg-black text-white font-mono py-3 w-full text-xl hover:text-[#ff0000] hover:border-[#ff0000] active:scale-95 mt-4 transition-all"
        >
          QUIT
        </button>
      </div>
      
      {blink && (
        <div className="absolute bottom-16 text-white text-[10px] font-mono">
          PRESS P TO CONTINUE
        </div>
      )}
    </div>
  );
}
