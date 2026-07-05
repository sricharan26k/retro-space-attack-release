import { Bullet, Missile } from '../entities/Bullet';

/**
 * Performance notes:
 * - shadowBlur is the single most expensive canvas property per-frame.
 *   It is eliminated entirely from all weapons. Visual weight is kept through
 *   flat opaque colors, multiple fillRect layers, and globalAlpha — all of
 *   which are cheap GPU compositing operations with no blur pass.
 * - Lightning/tesla zigzag uses sin-based deterministic offsets keyed on
 *   b.age instead of Math.random() — same jittery appearance without
 *   allocating new random numbers every frame per bullet.
 * - save/restore is skipped for simple bullet types (enemy, scatter, normal
 *   plasma) that don't need canvas transforms or state isolation.
 */
export function drawBullets(ctx: CanvasRenderingContext2D, bullets: Bullet[]) {
  ctx.shadowBlur = 0; // Ensure clean state; never set shadowBlur inside this function

  for (const b of bullets) {
    if (!b.active) continue;

    const bx = b.x, by = b.y;

    // ── Enemy frost bolt — icy blue, distinct from standard orange shots ───
    if (b.isEnemy && b.weaponType === 'frost') {
      ctx.fillStyle = 'rgba(120,210,255,0.3)';
      ctx.fillRect(bx - 4, by - 4, 8, 12);
      ctx.fillStyle = '#55bbff';
      ctx.beginPath();
      ctx.moveTo(bx, by - 7); ctx.lineTo(bx + 4, by); ctx.lineTo(bx, by + 7); ctx.lineTo(bx - 4, by);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx - 1, by - 2, 2, 4);
      continue;
    }

    // ── Enemy bullet — no shadow, no save/restore ──────────────────────────
    if (b.isEnemy) {
      ctx.fillStyle = '#ff6600';
      ctx.fillRect(bx - 3, by - 5, 6, 10);
      ctx.fillStyle = '#ffaa00';
      ctx.fillRect(bx - 2, by - 2, 4, 4);
      continue;
    }

    // ── Scatter pellet — cheap, many on screen at once ─────────────────────
    if (b.weaponType === 'scatter') {
      ctx.fillStyle = '#ffff00';
      ctx.fillRect(bx - 3, by - 3, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx - 1, by - 1, 3, 3);
      continue;
    }

    // ── Normal plasma — no shadow, no save/restore ─────────────────────────
    if (b.weaponType === 'plasma') {
      ctx.fillStyle = '#00ffff';
      ctx.fillRect(bx - 2, by - 6, 4, 12);
      ctx.fillStyle = 'rgba(0,255,255,0.35)';
      ctx.fillRect(bx - 1, by + 6, 2, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx - 1, by - 8, 2, 4);
      continue;
    }

    // ── Remaining types use translate — save/restore ───────────────────────
    ctx.save();
    ctx.translate(bx, by);

    switch (b.weaponType) {

      case 'fire': {
        // Flat pixel fireball — no shadow, 3 fillRect calls
        const flicker = Math.sin(b.age * 0.4) > 0 ? 1 : 0;
        ctx.fillStyle = 'rgba(255,60,0,0.4)';
        ctx.fillRect(-4, 4, 8, 8 + flicker * 2);
        ctx.fillStyle = '#ff8800';
        ctx.fillRect(-5, -5, 10, 10);
        ctx.fillStyle = '#ffdd00';
        ctx.fillRect(-3, -3, 6, 6);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1, -1, 3, 3);
        break;
      }

      case 'lightning': {
        // Single-pass zigzag — zero shadowBlur, flat cyan stroke only
        ctx.strokeStyle = '#44ddff';
        ctx.lineWidth = 2;
        ctx.lineCap = 'square';
        ctx.beginPath();
        let y = -11;
        ctx.moveTo(0, y);
        for (let i = 0; y < 11; i++) {
          y += 5;
          ctx.lineTo(Math.sin(b.age * 1.9 + i * 2.3) * 4, y);
        }
        ctx.stroke();
        // Bright 1-px white core overlaid — cheap second path
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        y = -11;
        ctx.moveTo(0, y);
        for (let i = 0; y < 11; i++) {
          y += 5;
          ctx.lineTo(Math.sin(b.age * 1.9 + i * 2.3) * 3, y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }

      case 'tesla': {
        // Wider zigzag, flat blue, no shadowBlur — 1 stroke + rect tip
        ctx.strokeStyle = '#88ccff';
        ctx.lineWidth = 3;
        ctx.lineCap = 'square';
        ctx.beginPath();
        let ty = -14;
        ctx.moveTo(0, ty);
        for (let i = 0; ty < 14; i++) {
          ty += 5;
          ctx.lineTo(Math.sin(b.age * 2.1 + i * 1.8) * 9, ty);
        }
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ty = -14;
        ctx.moveTo(0, ty);
        for (let i = 0; ty < 14; i++) {
          ty += 5;
          ctx.lineTo(Math.sin(b.age * 2.1 + i * 1.8 + 1.2) * 5, ty);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        // Tip — flat rect, zero shadow
        ctx.fillStyle = '#aaddff';
        ctx.fillRect(-3, -17, 6, 6);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1, -16, 3, 3);
        break;
      }

      case 'bomb': {
        // Bright orange body — clearly visible against dark backgrounds
        ctx.fillStyle = '#992200';
        ctx.fillRect(-8, -5, 16, 16);
        ctx.fillStyle = '#cc4400';
        ctx.fillRect(-6, -3, 12, 12);
        // Highlight stripe across middle
        ctx.fillStyle = '#ff6633';
        ctx.fillRect(-6, 0, 12, 3);
        // Top cap / fuse housing
        ctx.fillStyle = '#661100';
        ctx.fillRect(-3, -8, 8, 6);
        // Fuse wire
        ctx.strokeStyle = '#cccccc';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(1, -7);
        ctx.quadraticCurveTo(6, -13, 4, -19);
        ctx.stroke();
        // Bright animated fuse spark — large enough to see
        const sx = 4 + Math.round(Math.sin(b.age * 3.1) * 2);
        const sy = -19 + Math.round(Math.cos(b.age * 2.7) * 2);
        ctx.fillStyle = '#ffee00';
        ctx.fillRect(sx - 3, sy - 3, 6, 6);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - 1, sy - 1, 3, 3);
        break;
      }

      case 'nuke': {
        // No shadowBlur — flat pixelart warhead
        const pulse = Math.sin(b.age * 0.28) > 0 ? 1 : 0;
        ctx.fillStyle = '#2a3a2a';
        ctx.fillRect(-10, -10, 20, 24);
        ctx.fillStyle = '#445544';
        ctx.fillRect(-10, -10, 20, 6); // top cap
        // Pulsing border — cheap strokeRect instead of arc
        ctx.strokeStyle = pulse ? '#00ff44' : '#006622';
        ctx.lineWidth = 2;
        ctx.strokeRect(-8, -2, 16, 14);
        ctx.fillStyle = '#ffff00';
        ctx.fillRect(-10, 9, 10, 3);
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(0, 9, 10, 3);
        break;
      }

      case 'vortex': {
        // No shadowBlur — flat square + spinning corner dots
        const spin = b.age * 0.38;
        const dx = Math.round(Math.cos(spin) * 3);
        const dy = Math.round(Math.sin(spin) * 3);
        ctx.fillStyle = 'rgba(170,0,255,0.3)';
        ctx.fillRect(-7, -7, 14, 14);
        ctx.fillStyle = '#cc44ff';
        ctx.fillRect(-4, -4, 8, 8);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(dx - 1, dy - 1, 3, 3);
        ctx.fillRect(-dx - 1, -dy - 1, 3, 3);
        break;
      }

      case 'pulsar': {
        // No shadowBlur — globalAlpha fade + simple arc stroke only
        const radius = b.width / 2;
        const alpha = Math.max(0.15, 1 - b.age / 75);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#ff44ff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,200,255,0.6)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-2, -2, 4, 4);
        ctx.globalAlpha = 1;
        break;
      }

      case 'frost': {
        // Icy shard bolt — pale blue crystal with a bright core, trailing mist
        ctx.fillStyle = 'rgba(140,220,255,0.3)';
        ctx.fillRect(-4, -2, 8, 14);
        ctx.fillStyle = '#66ccff';
        ctx.beginPath();
        ctx.moveTo(0, -9); ctx.lineTo(4, 0); ctx.lineTo(0, 9); ctx.lineTo(-4, 0);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1, -3, 2, 6);
        break;
      }

      default: {
        ctx.fillStyle = '#00ffff';
        ctx.fillRect(-2, -6, 4, 12);
        break;
      }
    }

    ctx.restore();
  }
}

export function drawMissiles(ctx: CanvasRenderingContext2D, missiles: Missile[]) {
  for (const m of missiles) {
    if (!m.active) continue;

    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(Math.atan2(m.vy, m.vx) + Math.PI / 2);

    ctx.fillStyle = '#ff8800';
    ctx.fillRect(-2, 6, 4, 8 + Math.sin(m.life * 0.5) * 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-3, -6, 6, 12);
    ctx.fillRect(-2, -10, 4, 4);
    ctx.fillRect(-4, 0, 3, 6);
    ctx.fillRect(1, 0, 3, 6);

    ctx.restore();
  }
}

export function drawLaser(ctx: CanvasRenderingContext2D, playerX: number, playerY: number, _time: number) {
  // Fully flat: 4 fillRects, zero shadowBlur, zero arc calculations
  // Outer glow column (semi-transparent, wide)
  ctx.fillStyle = 'rgba(0,255,255,0.15)';
  ctx.fillRect(playerX - 8, 0, 16, playerY);

  // Inner beam columns
  ctx.fillStyle = '#00ccff';
  ctx.fillRect(playerX - 3, 0, 2, playerY);
  ctx.fillRect(playerX + 1, 0, 2, playerY);

  // Core — pure white 2-px center line
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(playerX - 1, 0, 2, playerY);
}
