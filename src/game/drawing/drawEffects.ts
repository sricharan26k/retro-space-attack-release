import { Explosion, Particle } from '../entities/Explosion';
import { PowerUp } from '../entities/PowerUp';
import { CANVAS_WIDTH } from '../utils/constants';
import { WarningMarker } from '../GameEngine';

export function drawExplosions(
  ctx: CanvasRenderingContext2D,
  explosions: Explosion[],
  scorePopups?: Array<{x:number; y:number; value:number; life:number; maxLife:number}>
) {
  for (const e of explosions) {
    if (!e.active) continue;
    ctx.save();
    ctx.translate(e.x, e.y);

    const progress  = 1 - e.life / e.maxLife;
    const maxRadius = 40 * e.scale;
    const alpha     = e.life / e.maxLife;
    ctx.globalAlpha = alpha;

    if (e.type === 'supernova') {
      // Bright expanding radial shockwave with a hot white core that blows
      // outward, then cools through yellow/orange as it fades.
      const ringR = progress * maxRadius;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = progress < 0.4 ? '#ffffff' : progress < 0.7 ? '#ffee66' : '#ff8822';
      ctx.shadowBlur = 26;
      ctx.shadowColor = ctx.strokeStyle as string;
      ctx.lineWidth = 6 * (1 - progress) + 1;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.6;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, ringR * 0.6, 0, Math.PI * 2);
      ctx.stroke();

      // Hot core, brightest at the start
      const coreR = Math.max(0, (1 - progress * 1.6)) * maxRadius * 0.4;
      if (coreR > 0.5) {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#ffffff';
        ctx.shadowBlur = 30;
        ctx.shadowColor = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, coreR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Radiating spark shards
      ctx.shadowBlur = 0;
      for (let i = 0; i < 16; i++) {
        const rA = Math.abs(Math.sin(e.x * 1.23 + e.y * 4.56 + i * 7.89));
        const angle = (i / 16) * Math.PI * 2 + rA;
        const dist = ringR * (0.8 + rA * 0.3);
        const size = 3 + rA * 3;
        ctx.fillStyle = progress < 0.5 ? '#ffffff' : '#ffaa33';
        ctx.fillRect(Math.cos(angle) * dist - size / 2, Math.sin(angle) * dist - size / 2, size, size);
      }
    } else if (e.type === 'blackhole') {
      // Dark core with an inward-swirling particle vortex — visually opposite
      // to the outward supernova blast.
      const coreR = 6 + Math.sin(progress * Math.PI) * maxRadius * 0.35;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#000000';
      ctx.shadowBlur = 20;
      ctx.shadowColor = '#7a1aff';
      ctx.beginPath();
      ctx.arc(0, 0, coreR, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = alpha * 0.8;
      ctx.strokeStyle = '#aa44ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, coreR + 3, 0, Math.PI * 2);
      ctx.stroke();

      // Inward swirling particles
      ctx.shadowBlur = 0;
      for (let i = 0; i < 14; i++) {
        const rA = Math.abs(Math.sin(e.x * 2.1 + e.y * 3.3 + i * 5.13));
        const spiralT = (progress * 3 + i / 14) % 1;
        const angle = i * 0.9 + spiralT * Math.PI * 2;
        const dist = maxRadius * (1 - spiralT) * (0.6 + rA * 0.4);
        const size = 2 + rA * 3;
        ctx.fillStyle = spiralT < 0.5 ? '#cc88ff' : '#5500aa';
        ctx.fillRect(Math.cos(angle) * dist - size / 2, Math.sin(angle) * dist - size / 2, size, size);
      }
    } else {
      const count = e.type === 'boss' ? 24 : 12;
      for (let i = 0; i < count; i++) {
        const rA = Math.abs(Math.sin(e.x * 1.23 + e.y * 4.56 + i * 7.89));
        const rB = Math.abs(Math.cos(e.x * 9.87 + e.y * 6.54 + i * 3.21));
        const angle = rA * Math.PI * 2;
        const dist  = progress * maxRadius * (0.5 + rB * 0.5);
        const size  = e.type === 'boss' ? 6 + rA * 4 : 4 + rA * 4;

        let color = '#fff';
        if (progress > 0.2) color = '#fa0';
        if (progress > 0.5) color = '#f00';
        if (progress > 0.8) color = '#400';

        ctx.fillStyle = color;
        ctx.fillRect(Math.cos(angle) * dist - size / 2, Math.sin(angle) * dist - size / 2, size, size);
      }
    }
    ctx.restore();
  }

  // Floating score popups
  if (scorePopups) {
    ctx.save();
    ctx.font = '8px "Press Start 2P"';
    ctx.textAlign = 'center';
    ctx.shadowBlur = 0;
    for (const sp of scorePopups) {
      ctx.globalAlpha = sp.life / sp.maxLife;
      ctx.fillStyle = '#ffff00';
      ctx.fillText('+' + sp.value, sp.x, sp.y);
    }
    ctx.restore();
  }
}

export function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  for (const p of particles) {
    if (!p.active) continue;
    ctx.save();
    ctx.globalAlpha = p.life / p.maxLife;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    ctx.restore();
  }
}

export function drawPowerUps(ctx: CanvasRenderingContext2D, powerUps: PowerUp[], time: number) {
  for (const p of powerUps) {
    if (!p.active) continue;
    ctx.save();
    ctx.translate(p.x, p.y + Math.sin(time * 0.1) * 3);

    let color = '#fff';
    if      (p.type === 'weapon_up')   color = '#00ffff';
    else if (p.type === 'missiles')    color = '#ffaa00';
    else if (p.type === 'laser')       color = '#ff44ff';
    else if (p.type === 'fire')        color = '#ff4400';
    else if (p.type === 'lightning')   color = '#ffff00';
    else if (p.type === 'pulsar')      color = '#ff00ff';
    else if (p.type === 'tesla')       color = '#4488ff';
    else if (p.type === 'bomb')        color = '#ff8800';
    else if (p.type === 'nuke')        color = '#00ff44';
    else if (p.type === 'scatter')     color = '#ffff44';
    else if (p.type === 'vortex')      color = '#aa00ff';
    else if (p.type === 'weapon_down') color = '#ff2200';
    else if (p.type === 'health_pack') color = '#00ff44';
    else if (p.type === 'shield')      color = '#88ffff';
    else if (p.type === 'score_bonus') color = '#ffd700';
    else if (p.type === 'screen_nuke') color = '#39ff14';
    else if (p.type === 'frost')       color = '#66ddff';

    // Screen-nuke: bigger, pulsing, more dramatic than a normal drop
    const isScreenNuke = p.type === 'screen_nuke';
    const pulse = isScreenNuke ? 0.8 + Math.sin(time * 0.15) * 0.2 : 1;
    if (isScreenNuke) ctx.scale(pulse, pulse);

    ctx.shadowBlur = isScreenNuke ? 22 : 14;
    ctx.shadowColor = color;
    ctx.fillStyle = color;

    // Pixel border box (28×28), larger ring for the screen-nuke
    if (isScreenNuke) {
      ctx.fillRect(-18, -18, 36, 3);
      ctx.fillRect(-18,  15, 36, 3);
      ctx.fillRect(-18, -15,  3, 30);
      ctx.fillRect( 15, -15,  3, 30);
    } else {
      ctx.fillRect(-14, -14, 28, 2);  // top
      ctx.fillRect(-14,  12, 28, 2);  // bottom
      ctx.fillRect(-14, -12,  2, 24); // left
      ctx.fillRect( 12, -12,  2, 24); // right
    }

    ctx.shadowBlur = 0;

    // ── Per-type icon ──────────────────────────────────────────────────────
    if (p.type === 'weapon_up') {
      // Bold upward arrow
      ctx.fillRect(-2, -6, 4, 8);
      ctx.fillRect(-6, -6, 12, 3);
      ctx.fillRect(-4, -9, 8, 3);

    } else if (p.type === 'missiles') {
      // Rocket with fins
      ctx.fillRect(-3, -6, 6, 10);
      ctx.fillRect(-2, -9, 4, 3);
      ctx.fillRect(-5, 3, 3, 4);
      ctx.fillRect(2, 3, 3, 4);

    } else if (p.type === 'laser') {
      // Diverging beam
      ctx.fillRect(-2, -8, 4, 16);
      ctx.fillRect(-6, -4, 4, 3);
      ctx.fillRect(2, -4, 4, 3);
      ctx.fillRect(-6, 2, 4, 3);
      ctx.fillRect(2, 2, 4, 3);

    } else if (p.type === 'fire') {
      // Flame: tapered pillar with spreading top
      ctx.fillRect(-2, -1, 4, 9);   // stem
      ctx.fillRect(-4, -5, 8, 4);   // mid spread
      ctx.fillRect(-3, -8, 6, 3);   // tip
      ctx.fillRect(-6, -3, 3, 4);   // left lick
      ctx.fillRect( 3, -3, 3, 4);   // right lick

    } else if (p.type === 'lightning') {
      // Zigzag lightning bolt
      ctx.fillRect(-2, -9, 5, 4);   // top segment
      ctx.fillRect(-4, -5, 8, 3);   // mid-left
      ctx.fillRect(-1, -2, 5, 3);   // mid-right
      ctx.fillRect(-4,  1, 7, 3);   // lower
      ctx.fillRect(-1,  4, 4, 4);   // tip

    } else if (p.type === 'pulsar') {
      // Concentric ring icon
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillRect(-2, -2, 4, 4); // center dot

    } else if (p.type === 'tesla') {
      // Wide arc bolt — broader than lightning
      ctx.fillRect(-1, -9, 6, 4);
      ctx.fillRect(-5, -5, 10, 3);
      ctx.fillRect(-2, -2, 7, 3);
      ctx.fillRect(-6,  1, 9, 3);
      ctx.fillRect(-1,  4, 5, 5);
      // Glow arcs
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(-6, -6, 4, 0, Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc( 5,  4, 4, Math.PI, 0); ctx.stroke();

    } else if (p.type === 'bomb') {
      // Circle body with fuse
      ctx.beginPath(); ctx.arc(0, 3, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.quadraticCurveTo(4, -9, 2, -12); ctx.stroke();
      ctx.fillRect(-1, -5, 2, 2);

    } else if (p.type === 'nuke') {
      // Tall warhead + radiation ring
      ctx.fillRect(-6, -4, 12, 12);
      ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(0, -12); ctx.lineTo(6, -4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 4, 5, 0, Math.PI * 2); ctx.stroke();

    } else if (p.type === 'scatter') {
      // Three diverging rays (shotgun)
      ctx.fillRect(-2, -9, 3, 6);         // center
      ctx.save();
      ctx.rotate(-0.45);
      ctx.fillRect(-2, -9, 3, 6);
      ctx.restore();
      ctx.save();
      ctx.rotate(0.45);
      ctx.fillRect(-2, -9, 3, 6);
      ctx.restore();
      ctx.fillRect(-7, 2, 14, 3);         // barrel

    } else if (p.type === 'vortex') {
      // Spiral: concentric arcs rotating
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 1.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 4, Math.PI, Math.PI * 2.5); ctx.stroke();
      ctx.fillRect(-2, -2, 4, 4); // center dot

    } else if (p.type === 'weapon_down') {
      // Bold downward arrow
      ctx.fillRect(-2, -2, 4, 8);
      ctx.fillRect(-6, 4, 12, 3);
      ctx.fillRect(-4, 7, 8, 3);

    } else if (p.type === 'health_pack') {
      // Bold green cross
      ctx.fillRect(-2, -7, 4, 14);
      ctx.fillRect(-7, -2, 14, 4);

    } else if (p.type === 'shield') {
      // Shield arch + base
      ctx.fillRect(-6, -8, 12, 3);
      ctx.fillRect(-8, -5, 3, 8);
      ctx.fillRect( 5, -5, 3, 8);
      ctx.fillRect(-5,  3, 10, 3);
      ctx.fillRect(-2,  5,  4, 3);

    } else if (p.type === 'score_bonus') {
      // 4-point star + center
      ctx.fillRect(-2, -8, 4, 4);
      ctx.fillRect(-2,  4, 4, 4);
      ctx.fillRect(-8, -2, 4, 4);
      ctx.fillRect( 4, -2, 4, 4);
      ctx.fillRect(-3, -3, 6, 6);

    } else if (p.type === 'screen_nuke') {
      // Radiation trefoil — three blades around a glowing core
      ctx.fillStyle = color;
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 10, -Math.PI / 7, Math.PI / 7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#000';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.stroke();

    } else if (p.type === 'frost') {
      // Snowflake: 3 crossing spokes with small tick marks
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3);
        ctx.beginPath();
        ctx.moveTo(0, -9); ctx.lineTo(0, 9);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -6); ctx.lineTo(-3, -8.5); ctx.moveTo(0, -6); ctx.lineTo(3, -8.5);
        ctx.moveTo(0, 6); ctx.lineTo(-3, 8.5); ctx.moveTo(0, 6); ctx.lineTo(3, 8.5);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
  }
}

/** Pulsing diamond markers for dive / boss heavy-attack telegraphs. */
export function drawWarningMarkers(ctx: CanvasRenderingContext2D, markers: WarningMarker[]) {
  for (const m of markers) {
    const alpha = m.life / m.maxLife;
    const pulse = Math.sin((1 - alpha) * Math.PI * 8) * 0.5 + 0.5;
    const s = 12 + pulse * 8;

    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.globalAlpha = 0.7 + alpha * 0.3;
    ctx.shadowBlur = 20;

    const color = m.type === 'boss' ? '#ff2200' : '#ffff00';
    ctx.strokeStyle = color;
    ctx.fillStyle = color + '44';
    ctx.shadowColor = color;
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 8;
    ctx.fillStyle = color;
    ctx.fillRect(-3, -3, 6, 6);

    ctx.restore();
  }
}

/** Centred zone-change announcement that fades in and out. */
export function drawThemeAnnouncement(
  ctx: CanvasRenderingContext2D,
  announcement: { text: string; life: number; maxLife: number } | null
) {
  if (!announcement) return;

  const fadeIn  = Math.min(1, announcement.life < announcement.maxLife
    ? (announcement.maxLife - announcement.life) / 20 : 1);
  const fadeOut = Math.min(1, announcement.life / 30);
  const alpha   = Math.min(fadeIn, fadeOut);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '10px "Press Start 2P"';
  ctx.textAlign = 'center';
  ctx.shadowBlur = 16;
  ctx.shadowColor = '#00ffff';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(announcement.text, CANVAS_WIDTH / 2, 120);
  ctx.restore();
}

/** Expanding shockwave rings from bomb/nuke detonations. */
export function drawBlastRings(
  ctx: CanvasRenderingContext2D,
  rings: Array<{ x: number; y: number; life: number; maxLife: number; maxRadius: number; color: string }>
) {
  if (rings.length === 0) return;
  ctx.save();
  for (const r of rings) {
    const t      = 1 - r.life / r.maxLife; // 0 → 1 as ring expands
    const radius = t * r.maxRadius;
    const alpha  = r.life / r.maxLife;     // fades out as ring expands

    // Primary ring
    ctx.globalAlpha = alpha * 0.9;
    ctx.strokeStyle = r.color;
    ctx.lineWidth   = 4 * alpha + 1;
    ctx.beginPath();
    ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    // White inner ring (appears after ring has grown a bit)
    if (radius > 25) {
      ctx.globalAlpha = alpha * 0.5;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth   = 2 * alpha;
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** Boss laser beam — drawn from world coordinates (not translated). */
export function drawBossLaser(
  ctx: CanvasRenderingContext2D,
  bossX: number, bossY: number,
  angle: number,
  alpha: number
) {
  if (alpha <= 0) return;
  const len = 900;
  const dx = Math.cos(angle) * len;
  const dy = Math.sin(angle) * len;

  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);

  ctx.shadowBlur = 30;
  ctx.shadowColor = '#00ffff';
  ctx.strokeStyle = '#00ffff';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(bossX, bossY);
  ctx.lineTo(bossX + dx, bossY + dy);
  ctx.stroke();

  ctx.shadowBlur = 10;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(bossX, bossY);
  ctx.lineTo(bossX + dx, bossY + dy);
  ctx.stroke();

  ctx.restore();
}
