import React, { useRef, useEffect } from 'react';
import { GameEngine } from './GameEngine';
import { drawPlayer } from './drawing/drawPlayer';
import { drawEnemy } from './drawing/drawEnemies';
import { drawBoss } from './drawing/drawBoss';
import { drawBullets, drawMissiles, drawLaser } from './drawing/drawBullets';
import { drawExplosions, drawParticles, drawPowerUps, drawWarningMarkers, drawThemeAnnouncement, drawBossLaser, drawBlastRings } from './drawing/drawEffects';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from './utils/constants';

interface GameCanvasProps {
  skin: number;
  onStateChange: (state: any) => void;
  onGameOver: () => void;
  isPaused: boolean;
}

// Cached vignette gradient — created once, reused every frame (no per-frame allocation)
let _vignetteGradient: CanvasGradient | null = null;
function getVignetteGradient(ctx: CanvasRenderingContext2D): CanvasGradient {
  if (!_vignetteGradient) {
    _vignetteGradient = ctx.createRadialGradient(
      CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_WIDTH * 0.4,
      CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_HEIGHT * 0.7,
    );
    _vignetteGradient.addColorStop(0, 'transparent');
    _vignetteGradient.addColorStop(1, 'rgba(0,0,0,0.6)');
  }
  return _vignetteGradient;
}

// Pre-rendered CRT scanline overlay — built once into an offscreen canvas
// instead of looping ~211 fillRect calls per frame (costly on weaker/mobile GPUs).
let _scanlineCanvas: HTMLCanvasElement | null = null;
function getScanlineOverlay(): HTMLCanvasElement {
  if (!_scanlineCanvas) {
    const c = document.createElement('canvas');
    c.width = CANVAS_WIDTH;
    c.height = CANVAS_HEIGHT;
    const octx = c.getContext('2d')!;
    octx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < CANVAS_HEIGHT; y += 4) {
      octx.fillRect(0, y, CANVAS_WIDTH, 2);
    }
    _scanlineCanvas = c;
  }
  return _scanlineCanvas;
}

// Detect lower-powered / mobile devices (Android in particular) so we can
// clamp expensive `ctx.shadowBlur` glow effects — shadowBlur forces a slow
// software compositing path on many mobile browsers and is the single
// biggest per-frame cost with this many glowing sprites on screen at once.
const IS_LOW_POWER_DEVICE =
  typeof navigator !== 'undefined' &&
  (/Android/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 0 && /Mobi/i.test(navigator.userAgent)));

/** Wrap a 2D context so `shadowBlur` assignments are clamped on low-power
 *  devices. Drawing code across the game still sets shadowBlur normally —
 *  this transparently reduces the actual blur radius applied to the canvas
 *  without needing to touch every draw call site. */
function applyShadowBlurClamp(ctx: CanvasRenderingContext2D) {
  if (!IS_LOW_POWER_DEVICE) return;
  const proto = Object.getPrototypeOf(ctx);
  const desc = Object.getOwnPropertyDescriptor(proto, 'shadowBlur');
  if (!desc || !desc.get || !desc.set) return;
  const MAX_BLUR = 6;
  Object.defineProperty(ctx, 'shadowBlur', {
    configurable: true,
    get() { return desc.get!.call(ctx); },
    set(v: number) { desc.set!.call(ctx, v > MAX_BLUR ? MAX_BLUR : v); },
  });
}

export default function GameCanvas({ skin, onStateChange, onGameOver, isPaused }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const reqRef    = useRef<number | undefined>(undefined);

  useEffect(() => {
    engineRef.current = new GameEngine(skin, onStateChange, onGameOver);
    return () => {
      if (reqRef.current) cancelAnimationFrame(reqRef.current);
      engineRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !engineRef.current) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    applyShadowBlurClamp(ctx);

    const loop = () => {
      if (!isPaused) engineRef.current!.update();
      render(ctx, engineRef.current!);
      reqRef.current = requestAnimationFrame(loop);
    };
    reqRef.current = requestAnimationFrame(loop);
    return () => { if (reqRef.current) cancelAnimationFrame(reqRef.current); };
  }, [isPaused]);

  // Clear isTouching whenever the game pauses or the tab loses visibility
  // so a stale-true flag can't cause instant firing on resume.
  useEffect(() => {
    if (isPaused) engineRef.current?.setTouching(false);
  }, [isPaused]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) engineRef.current?.setTouching(false);
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  useEffect(() => {
    const handleResize = () => {
      const scale = Math.min(window.innerWidth / CANVAS_WIDTH, window.innerHeight / CANVAS_HEIGHT);
      if (canvasRef.current) {
        canvasRef.current.style.width  = `${CANVAS_WIDTH  * scale}px`;
        canvasRef.current.style.height = `${CANVAS_HEIGHT * scale}px`;
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const render = (ctx: CanvasRenderingContext2D, engine: GameEngine) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    engine.bgRenderer.draw(ctx);

    // ── Shaken layer (world-space) ──────────────────────────────────────────
    ctx.save();
    ctx.translate(engine.shakeX, engine.shakeY);

    if (engine.boss.active) {
      drawBoss(ctx, engine.boss);
      if (engine.boss.laserActive) drawBossLaser(ctx, engine.boss.x, engine.boss.y, engine.boss.laserAngle, 1);
    }
    const themeIndex  = engine.bgRenderer.themeIndex;
    const themeAccent = engine.bgRenderer.themes[themeIndex]?.starAccent ?? '#0f0';
    engine.enemies.forEach(e => drawEnemy(ctx, e, themeAccent, themeIndex));
    drawWarningMarkers(ctx, engine.warnMarkers);
    drawPowerUps(ctx, engine.powerUps, engine.time);

    if (engine.player.laserActive) {
      drawLaser(ctx, engine.player.x, engine.player.y, engine.time);
    }

    drawBullets(ctx, engine.bullets);
    drawMissiles(ctx, engine.missiles);
    drawPlayer(ctx, engine.player, themeIndex);

    drawParticles(ctx, engine.particles);
    drawBlastRings(ctx, engine.blastRings);
    drawExplosions(ctx, engine.explosions, engine.scorePopups);

    if (engine.screenFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${engine.screenFlash})`;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }

    ctx.restore();

    // ── Screen-space HUD overlays (don't shake) ─────────────────────────────
    drawThemeAnnouncement(ctx, engine.themeAnnouncement);

    // CRT scanlines — pre-rendered overlay, blitted in one draw call
    ctx.drawImage(getScanlineOverlay(), 0, 0);

    // Vignette (cached gradient)
    ctx.fillStyle = getVignetteGradient(ctx);
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPaused || !engineRef.current || !canvasRef.current) return;
    const rect   = canvasRef.current.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH  / rect.width;
    const scaleY = CANVAS_HEIGHT / rect.height;
    const x      = (e.clientX - rect.left)  * scaleX;
    const y      = (e.clientY - rect.top)   * scaleY;
    engineRef.current.setPointerTarget(x, y);
    engineRef.current.setTouching(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPaused || !engineRef.current || !canvasRef.current) return;
    const rect   = canvasRef.current.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH  / rect.width;
    const scaleY = CANVAS_HEIGHT / rect.height;
    const x      = (e.clientX - rect.left)  * scaleX;
    const y      = (e.clientY - rect.top)   * scaleY;
    engineRef.current.setPointerTarget(x, y);
  };

  const handlePointerUp = () => {
    engineRef.current?.setTouching(false);
  };

  return (
    <canvas
      ref={canvasRef}
      width={CANVAS_WIDTH}
      height={CANVAS_HEIGHT}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="touch-none bg-black cursor-crosshair shadow-[0_0_50px_rgba(0,255,255,0.1)]"
    />
  );
}
