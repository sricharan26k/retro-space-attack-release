import { Player } from '../entities/Player';

/**
 * 7 visual ship families, one per theme group (pair of themes).
 * themeGroup = Math.floor(themeIndex / 2) % 7
 *
 * Group 0 — Cyan Interceptor  (Deep Space / Nebula)
 * Group 1 — Gold Scout        (Amber Zone / Ice Sector)
 * Group 2 — Violet Phantom    (Void Sector / Fire Zone)
 * Group 3 — Steel Mech        (Azure Rift / Crimson Veil)
 * Group 4 — Emerald Strider   (Emerald Core / Solar Flare)
 * Group 5 — Teal Specter      (Dark Matter / Hyper Gate)
 * Group 6 — Crimson Fire Hawk (Inferno Belt / Omega Deep)
 */

export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: Player,
  themeIndex: number = 0,
) {
  if (player.isDead) return;

  ctx.save();
  ctx.translate(player.x, player.y);

  const group = Math.floor(themeIndex / 2) % 7;
  const t = Math.floor(player.tilt * 8);                      // wing-tilt offset
  const fh = 4 + Math.abs(Math.sin(player.tilt * 3 + Date.now() * 0.015)) * 8; // flame height

  // Each group picks a geometry (A = narrow, B = wide cruiser, C = tall scout)
  // and a colour palette.
  switch (group) {

    // ── Group 0: Cyan Interceptor (geometry A) ──────────────────────────────
    case 0: {
      const body = '#00ccff', accent = '#ffffff', engine = '#0044ff', flame = '#00aaff';
      ctx.shadowBlur = 8; ctx.shadowColor = '#00ffff';
      _drawGeomA(ctx, t, fh, body, accent, engine, flame);
      ctx.shadowBlur = 0;
      break;
    }

    // ── Group 1: Gold Scout (geometry C) ───────────────────────────────────
    case 1: {
      const body = '#ddaa00', accent = '#ffee88', engine = '#aa6600', flame = '#ffdd00';
      ctx.shadowBlur = 8; ctx.shadowColor = '#ffcc00';
      _drawGeomC(ctx, t, fh, body, accent, engine, flame);
      ctx.shadowBlur = 0;
      break;
    }

    // ── Group 2: Violet Phantom (geometry B) ───────────────────────────────
    case 2: {
      const body = '#bb00ee', accent = '#ee88ff', engine = '#660088', flame = '#ff44ff';
      ctx.shadowBlur = 8; ctx.shadowColor = '#cc00ff';
      _drawGeomB(ctx, t, fh, body, accent, engine, flame);
      ctx.shadowBlur = 0;
      break;
    }

    // ── Group 3: Steel Mech (geometry A) ───────────────────────────────────
    case 3: {
      const body = '#3366cc', accent = '#99bbff', engine = '#112255', flame = '#4488ff';
      ctx.shadowBlur = 8; ctx.shadowColor = '#4488ff';
      _drawGeomA(ctx, t, fh, body, accent, engine, flame);
      ctx.shadowBlur = 0;
      break;
    }

    // ── Group 4: Emerald Strider (geometry C) ──────────────────────────────
    case 4: {
      const body = '#00bb44', accent = '#88ffaa', engine = '#005522', flame = '#44ff88';
      ctx.shadowBlur = 8; ctx.shadowColor = '#00ff66';
      _drawGeomC(ctx, t, fh, body, accent, engine, flame);
      ctx.shadowBlur = 0;
      break;
    }

    // ── Group 5: Teal Specter (geometry B) ─────────────────────────────────
    case 5: {
      const body = '#009999', accent = '#aaffff', engine = '#003333', flame = '#00ffee';
      ctx.shadowBlur = 8; ctx.shadowColor = '#00ffdd';
      _drawGeomB(ctx, t, fh, body, accent, engine, flame);
      ctx.shadowBlur = 0;
      break;
    }

    // ── Group 6: Crimson Fire Hawk (geometry A) ─────────────────────────────
    default: {
      const body = '#cc2200', accent = '#ff8866', engine = '#660000', flame = '#ff4400';
      ctx.shadowBlur = 8; ctx.shadowColor = '#ff2200';
      _drawGeomA(ctx, t, fh, body, accent, engine, flame);
      ctx.shadowBlur = 0;
      break;
    }
  }

  // ── Shield ring (drawn on top, theme-tinted) ────────────────────────────
  if (player.shieldActive) {
    const pulse = Math.sin(player.shieldTimer * 0.3) * 0.35 + 0.65;
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#00ffff';
    ctx.strokeStyle = `rgba(0,255,255,${pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(0,255,255,${pulse * 0.35})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Geometry A — Narrow twin-engine interceptor.
 * Used by groups 0 (cyan), 3 (steel), 6 (crimson).
 */
function _drawGeomA(
  ctx: CanvasRenderingContext2D,
  t: number, fh: number,
  body: string, accent: string, engine: string, flame: string,
) {
  // Engine flames
  ctx.fillStyle = flame;
  ctx.fillRect(-6, 12, 4, Math.ceil(fh));
  ctx.fillRect( 2, 12, 4, Math.ceil(fh));
  ctx.fillStyle = '#fff';
  ctx.fillRect(-5, 12, 2, Math.ceil(fh * 0.6));
  ctx.fillRect( 3, 12, 2, Math.ceil(fh * 0.6));
  // Nose tip
  ctx.fillStyle = accent;
  ctx.fillRect(-3, -10, 6, 4);
  // Central hull
  ctx.fillStyle = body;
  ctx.fillRect(-5, -6, 10, 14);
  // Wing strakes
  ctx.fillStyle = accent;
  ctx.fillRect(-15 + t, 0, 4, 8);
  ctx.fillRect( 11 + t, 0, 4, 8);
  ctx.fillStyle = body;
  ctx.fillRect(-11, -2, 6, 10);
  ctx.fillRect(  5, -2, 6, 10);
  // Engine pods
  ctx.fillStyle = engine;
  ctx.fillRect(-7, 8, 4, 4);
  ctx.fillRect( 3, 8, 4, 4);
  // Cockpit
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#000';
  ctx.fillRect(-2, -2, 4, 6);
}

/**
 * Geometry B — Wide saucer-style cruiser.
 * Used by groups 2 (violet) and 5 (teal).
 */
function _drawGeomB(
  ctx: CanvasRenderingContext2D,
  t: number, fh: number,
  body: string, accent: string, engine: string, flame: string,
) {
  // Wide engine flames
  ctx.fillStyle = flame;
  ctx.fillRect(-10, 10, 20, Math.ceil(fh));
  ctx.fillStyle = '#fff';
  ctx.fillRect(-6, 10, 12, Math.ceil(fh * 0.6));
  // Wide hull
  ctx.fillStyle = body;
  ctx.fillRect(-12, -8, 24, 18);
  // Wing tips
  ctx.fillStyle = accent;
  ctx.fillRect(-16 + t, 2, 4, 10);
  ctx.fillRect( 12 + t, 2, 4, 10);
  // Engine nozzles
  ctx.fillStyle = engine;
  ctx.fillRect(-12, 10, 8, 4);
  ctx.fillRect(  4, 10, 8, 4);
  // Cockpit dome
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#000';
  ctx.fillRect(-4, -4, 8, 4);
  ctx.fillStyle = accent;
  ctx.fillRect(-3, -3, 6, 2);
}

/**
 * Geometry C — Tall slender scout.
 * Used by groups 1 (gold) and 4 (emerald).
 */
function _drawGeomC(
  ctx: CanvasRenderingContext2D,
  t: number, fh: number,
  body: string, accent: string, engine: string, flame: string,
) {
  // Single center flame
  ctx.fillStyle = flame;
  ctx.fillRect(-4, 14, 8, Math.ceil(fh));
  ctx.fillStyle = '#fff';
  ctx.fillRect(-2, 14, 4, Math.ceil(fh * 0.6));
  // Nose spike
  ctx.fillStyle = accent;
  ctx.fillRect(-2, -14, 4, 10);
  // Hull
  ctx.fillStyle = body;
  ctx.fillRect(-6, -4, 12, 18);
  // Side fins
  ctx.fillStyle = accent;
  ctx.fillRect(-12 + t, 4, 6, 4);
  ctx.fillRect(  6 + t, 4, 6, 4);
  // Engine vent
  ctx.fillStyle = engine;
  ctx.fillRect(-4, 14, 8, 2);
  // Cockpit slit
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#000';
  ctx.fillRect(-2, -2, 4, 8);
  ctx.fillStyle = accent;
  ctx.fillRect(-1, -1, 3, 5);
}
