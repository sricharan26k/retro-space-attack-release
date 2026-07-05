import React, { useEffect, useState } from 'react';
import GameCanvas from '../game/GameCanvas';
import { useGameStore } from '../game/stores/GameStore';

export default function GameScreen() {
  const {
    screen, setScreen,
    score, setScore,
    wave, setWave,
    hp, setHp,
    weaponLevel, setWeaponLevel,
    skin,
    combo, setCombo,
    comboMultiplier, setComboMultiplier
  } = useGameStore();

  const [fireActive,      setFireActive]      = useState(false);
  const [lightningActive, setLightningActive] = useState(false);
  const [pulsarActive,    setPulsarActive]    = useState(false);
  const [teslaActive,     setTeslaActive]     = useState(false);
  const [bombActive,      setBombActive]      = useState(false);
  const [nukeActive,      setNukeActive]      = useState(false);
  const [scatterActive,   setScatterActive]   = useState(false);
  const [vortexActive,    setVortexActive]    = useState(false);
  const [frostActive,     setFrostActive]     = useState(false);
  const [lives,           setLives]           = useState(3);
  const [isUltraBoss,    setIsUltraBoss]     = useState(false);
  const [ultraBlink,     setUltraBlink]      = useState(true);

  useEffect(() => {
    if (!isUltraBoss) return;
    const id = setInterval(() => setUltraBlink(b => !b), 400);
    return () => clearInterval(id);
  }, [isUltraBoss]);

  const handleStateChange = (newState: any) => {
    if (newState.score !== undefined) setScore(newState.score);
    if (newState.wave !== undefined) setWave(newState.wave);
    if (newState.hp !== undefined) setHp(newState.hp);
    if (newState.weaponLevel !== undefined) setWeaponLevel(newState.weaponLevel);
    if (newState.combo !== undefined) setCombo(newState.combo);
    if (newState.comboMultiplier !== undefined) setComboMultiplier(newState.comboMultiplier);
    if (newState.lives !== undefined) setLives(newState.lives);
    if (newState.isUltraBoss !== undefined) setIsUltraBoss(newState.isUltraBoss);
    if ('fireActive'      in newState) setFireActive(newState.fireActive);
    if ('lightningActive' in newState) setLightningActive(newState.lightningActive);
    if ('pulsarActive'    in newState) setPulsarActive(newState.pulsarActive);
    if ('teslaActive'     in newState) setTeslaActive(newState.teslaActive);
    if ('bombActive'      in newState) setBombActive(newState.bombActive);
    if ('nukeActive'      in newState) setNukeActive(newState.nukeActive);
    if ('scatterActive'   in newState) setScatterActive(newState.scatterActive);
    if ('vortexActive'    in newState) setVortexActive(newState.vortexActive);
    if ('frostActive'     in newState) setFrostActive(newState.frostActive);
  };

  const handleGameOver = () => {
    setScreen('gameover');
  };

  const [hpBlink, setHpBlink] = useState(false);
  useEffect(() => {
    if (hp <= 30 && hp > 0) {
      const interval = setInterval(() => setHpBlink(b => !b), 500);
      return () => clearInterval(interval);
    }
    setHpBlink(false);
    return undefined;
  }, [hp]);

  const activeCount = [fireActive, lightningActive, pulsarActive, teslaActive, bombActive, nukeActive, scatterActive, vortexActive, frostActive].filter(Boolean).length;

  return (
    <div className="relative w-full h-[100dvh] flex justify-center items-center bg-black overflow-hidden select-none">
      <GameCanvas
        skin={skin}
        onStateChange={handleStateChange}
        onGameOver={handleGameOver}
        isPaused={screen === 'pause'}
      />

      {/* HUD OVERLAY */}
      <div className="absolute inset-0 pointer-events-none max-w-[390px] mx-auto w-full h-[100dvh]">
        {/* Top bar — safe-top pushes content below the Android status bar */}
        <div className="absolute top-0 left-4 right-4 safe-top flex justify-between items-center">
          <span className="text-[#ffff00] font-mono text-sm">SC:{score.toString().padStart(6, '0')}</span>

          <div className="flex flex-col items-center gap-0.5">
            <button
              className="pointer-events-auto font-mono text-sm text-white hover:text-[#ffff00] active:scale-95 transition-transform px-2"
              onClick={() => setScreen('pause')}
            >
              {'>||<'}
            </button>
            {isUltraBoss && (
              <span className={`font-mono text-[8px] text-[#ffd700] tracking-widest transition-opacity ${ultraBlink ? 'opacity-100' : 'opacity-30'}`}
                style={{ textShadow: '0 0 8px #ffd700, 0 0 16px #ff8800' }}>
                ⚡ULTRA⚡
              </span>
            )}
          </div>

          <span className="text-[#00ff44] font-mono text-sm">WV:{wave.toString().padStart(2, '0')}</span>
        </div>

        {/* COMBO */}
        {comboMultiplier > 1 && (
          <div className="absolute top-20 left-0 right-0 flex justify-center">
            <span className={`font-mono text-4xl animate-pulse ${comboMultiplier >= 4 ? 'text-[#ff8800] retro-glow-yellow' : 'text-[#ffff00] retro-glow-yellow'}`}>
              x{comboMultiplier}
            </span>
          </div>
        )}

        {/* Bottom bar — safe-bottom keeps content above the Android nav bar */}
        <div className="absolute bottom-0 left-4 right-4 safe-bottom flex justify-between items-end">
          {/* Lives + HP column */}
          <div className="flex flex-col gap-1">
            {/* Hearts row */}
            <div className="flex gap-0.5 items-center">
              {Array.from({ length: 5 }).map((_, i) => (
                <span
                  key={i}
                  className={`text-lg leading-none transition-all duration-200 ${
                    i < lives
                      ? 'text-[#ff2255]'
                      : 'text-gray-700'
                  } ${i === lives - 1 && lives <= 1 ? 'animate-pulse' : ''}`}
                  style={{ textShadow: i < lives ? '0 0 6px #ff2255' : 'none' }}
                >
                  {i < lives ? '♥' : '♡'}
                </span>
              ))}
            </div>
            {isUltraBoss && (
              <div className={`font-mono text-[7px] text-[#ffd700] transition-opacity ${ultraBlink ? 'opacity-100' : 'opacity-50'}`}
                style={{ textShadow: '0 0 6px #ffd700' }}>
                ♥ KILL = +LIFE
              </div>
            )}
            {/* HP Bar */}
            <div className="w-32">
              <div className={`h-4 pixel-border border-white bg-black p-0.5 ${hpBlink ? 'opacity-50' : 'opacity-100'}`}>
                <div
                  className={`h-full transition-all duration-100 ${hp > 60 ? 'bg-[#00ff44]' : hp > 30 ? 'bg-[#ffff00]' : 'bg-[#ff0000]'}`}
                  style={{ width: `${Math.max(0, hp)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Weapon display */}
          <div className="flex flex-col items-end gap-1">
            {/* Combo label when 2+ specials are active */}
            {activeCount >= 2 && (
              <div className="font-mono text-[8px] text-white animate-pulse tracking-widest">
                {activeCount === 3 ? '★ COMBO ★' : '★ COMBO'}
              </div>
            )}
            {/* Individual special weapon badges — up to 8 can stack */}
            <div className="flex flex-wrap gap-1 justify-end max-w-[160px]">
              {fireActive      && <div className="font-mono text-[7px] px-1 py-0.5 pixel-border border-[#ff4400] text-[#ff4400] bg-[rgba(255,68,0,0.18)] animate-pulse">FIRE</div>}
              {lightningActive && <div className="font-mono text-[7px] px-1 py-0.5 pixel-border border-[#ffff00] text-[#ffff00] bg-[rgba(255,255,0,0.15)] animate-pulse">BOLT</div>}
              {pulsarActive    && <div className="font-mono text-[7px] px-1 py-0.5 pixel-border border-[#ff00ff] text-[#ff00ff] bg-[rgba(255,0,255,0.18)] animate-pulse">PLSR</div>}
              {teslaActive     && <div className="font-mono text-[7px] px-1 py-0.5 pixel-border border-[#4488ff] text-[#4488ff] bg-[rgba(68,136,255,0.18)] animate-pulse">TSLA</div>}
              {bombActive      && <div className="font-mono text-[7px] px-1 py-0.5 pixel-border border-[#ff8800] text-[#ff8800] bg-[rgba(255,136,0,0.18)] animate-pulse">BOMB</div>}
              {nukeActive      && <div className="font-mono text-[7px] px-1 py-0.5 pixel-border border-[#00ff44] text-[#00ff44] bg-[rgba(0,255,68,0.18)] animate-pulse">NUKE</div>}
              {scatterActive   && <div className="font-mono text-[7px] px-1 py-0.5 pixel-border border-[#ffff44] text-[#ffff44] bg-[rgba(255,255,68,0.15)] animate-pulse">SCAT</div>}
              {vortexActive    && <div className="font-mono text-[7px] px-1 py-0.5 pixel-border border-[#aa00ff] text-[#aa00ff] bg-[rgba(170,0,255,0.18)] animate-pulse">VRTX</div>}
              {frostActive     && <div className="font-mono text-[7px] px-1 py-0.5 pixel-border border-[#88ffff] text-[#88ffff] bg-[rgba(136,255,255,0.18)] animate-pulse">FRST</div>}
            </div>
            {/* Plasma weapon level dots */}
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map(lvl => (
                <div
                  key={lvl}
                  className={`w-3 h-5 pixel-border ${lvl <= weaponLevel ? 'border-[#00ffff] bg-[#00ffff]' : 'border-gray-600 bg-transparent'}`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
