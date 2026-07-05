import { Boss } from '../entities/Boss';

interface BossPalette {
  glow: string;
  hullLight: string;
  hullDark: string;
  turret: string;
}

// 7 palettes — one per theme group (pair of themes)
const PALETTES: BossPalette[] = [
  // Type 0 — Hive Queen        (Deep Space / Nebula — purple)
  { glow: '#cc00ff', hullLight: '#cc00ff', hullDark: '#660088', turret: '#440055' },
  // Type 1 — Carapace Dreadnought (Amber / Ice — green)
  { glow: '#22ff66', hullLight: '#22ff66', hullDark: '#0a5522', turret: '#083311' },
  // Type 2 — Ion Serpent       (Void / Fire — cyan)
  { glow: '#00ccff', hullLight: '#00ccff', hullDark: '#005577', turret: '#003344' },
  // Type 3 — Crystal Citadel  (Azure / Crimson — gold)
  { glow: '#ffcc00', hullLight: '#ffdd44', hullDark: '#664400', turret: '#886600' },
  // Type 4 — Void Reaper      (Emerald / Solar — blood-red)
  { glow: '#dd0044', hullLight: '#ff4488', hullDark: '#660022', turret: '#440011' },
  // Type 5 — Iron Titan       (Dark Matter / Hyper — steel-blue)
  { glow: '#4488ff', hullLight: '#88aaff', hullDark: '#112266', turret: '#1133aa' },
  // Type 6 — Inferno Drake    (Inferno / Omega — orange-red)
  { glow: '#ff5500', hullLight: '#ff8844', hullDark: '#662200', turret: '#441100' },
];

export function drawBoss(ctx: CanvasRenderingContext2D, boss: Boss) {
  if (!boss.active) return;

  const palette = PALETTES[boss.bossType] ?? PALETTES[0];

  ctx.save();
  ctx.translate(boss.x, boss.y);

  // Hit-flash (white on damage)
  if (boss.flashTimer > 0 && boss.heavyAttackWindup === 0 && boss.laserWindup === 0 && boss.frostBreathWindup === 0) {
    ctx.fillStyle = '#fff';
    ctx.shadowBlur = 0;
    ctx.fillRect(-boss.width / 2, -boss.height / 2, boss.width, boss.height);
    ctx.restore();
    return;
  }

  // Attack-windup glow overrides palette glow
  if (boss.laserWindup > 0) {
    const pulse = Math.sin(boss.laserWindup * 0.5) * 0.5 + 0.5;
    ctx.shadowBlur = 25 + pulse * 35;
    ctx.shadowColor = '#00ffff';
  } else if (boss.heavyAttackWindup > 0) {
    const pulse = Math.sin(boss.heavyAttackWindup * 0.7) * 0.5 + 0.5;
    ctx.shadowBlur = 25 + pulse * 25;
    ctx.shadowColor = '#ff2200';
  } else if (boss.missileVolleyWindup > 0) {
    const pulse = Math.sin(boss.missileVolleyWindup * 0.6) * 0.5 + 0.5;
    ctx.shadowBlur = 20 + pulse * 20;
    ctx.shadowColor = '#ff8800';
  } else if (boss.frostBreathWindup > 0 || boss.frostBreathActive > 0) {
    const pulse = Math.sin((boss.frostBreathWindup || boss.frostBreathActive) * 0.6) * 0.5 + 0.5;
    ctx.shadowBlur = 20 + pulse * 25;
    ctx.shadowColor = '#66ddff';
  } else {
    ctx.shadowBlur = 20;
    ctx.shadowColor = palette.glow;
  }

  // Ultra boss — pulsing golden/crimson aura rings expanding outward
  if (boss.isUltra) {
    for (let r = 0; r < 3; r++) {
      const phase = ((boss.time * 0.033) + r / 3) % 1;
      const radius = 75 + phase * 110;
      const alpha  = (1 - phase) * 0.5;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle  = r % 2 === 0 ? '#ffd700' : '#ff4400';
      ctx.shadowBlur   = 28;
      ctx.shadowColor  = r % 2 === 0 ? '#ffd700' : '#ff4400';
      ctx.lineWidth    = 3;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Dispatch hull drawing — ultra boss hull is drawn 1.35× larger
  ctx.save();
  if (boss.isUltra) ctx.scale(1.35, 1.35);
  switch (boss.bossType) {
    case 0: drawHiveQueenHull(ctx, boss, palette); break;
    case 1: drawCarapaceHull(ctx, boss, palette); break;
    case 2: drawIonSerpentHull(ctx, boss, palette); break;
    case 3: drawCrystalCitadelHull(ctx, boss, palette); break;
    case 4: drawVoidReaperHull(ctx, boss, palette); break;
    case 5: drawIronTitanHull(ctx, boss, palette); break;
    default: drawInfernoDrakeHull(ctx, boss, palette); break;
  }
  ctx.restore();

  // Engine thrust
  ctx.shadowBlur = 0;
  ctx.fillStyle = (boss.time % 10 < 5) ? '#0ff' : palette.hullLight;
  const thrustH = 10 + Math.abs(Math.sin(boss.time * 0.18)) * 15;
  ctx.fillRect(-20, 30, 8, thrustH);
  ctx.fillRect( -4, 30, 8, thrustH + 5);
  ctx.fillRect( 12, 30, 8, thrustH);

  // Core — colour shifts by phase
  let coreColor = '#ffffff';
  if (boss.phase === 2) coreColor = (boss.time % 20 < 10) ? '#ffaa00' : '#ffffff';
  else if (boss.phase === 3) coreColor = (boss.time % 10 < 5) ? '#ff0000' : '#ffaa00';
  if (boss.heavyAttackWindup > 0) coreColor = (boss.heavyAttackWindup % 4 < 2) ? '#ff0000' : '#ff8800';
  if (boss.laserWindup > 0)       coreColor = (boss.laserWindup % 4 < 2)       ? '#00ffff' : '#ffffff';
  if (boss.missileVolleyWindup > 0) coreColor = (boss.missileVolleyWindup % 4 < 2) ? '#ff8800' : '#ffff00';
  if (boss.frostBreathWindup > 0 || boss.frostBreathActive > 0) coreColor = '#aaeeff';

  ctx.fillStyle = coreColor;
  ctx.shadowBlur = 15;
  ctx.shadowColor = coreColor;
  ctx.fillRect(-6, -6, 12, 12);

  // HP bar above boss — ultra boss gets a wider gold-bordered bar
  ctx.shadowBlur = 0;
  const barW = boss.isUltra ? 120 : 80, barH = 8;
  const hpPct = boss.hp / boss.maxHp;
  ctx.fillStyle = boss.isUltra ? '#ffd700' : '#fff';
  ctx.fillRect(-barW/2 - 1, -45 - 1, barW + 2, barH + 2);
  ctx.fillStyle = '#000';
  ctx.fillRect(-barW/2, -45, barW, barH);
  ctx.fillStyle = hpPct < 0.3 ? '#ff0000' : hpPct < 0.6 ? '#ffff00' : '#00ff44';
  ctx.fillRect(-barW/2, -45, barW * hpPct, barH);

  // Phase indicators
  ctx.fillStyle = boss.isUltra ? '#ffd700' : '#fff';
  for (let i = 0; i < boss.phase; i++) ctx.fillRect(-barW/2 + i * 6, -34, 4, 4);

  // Ultra boss — permanent name + life-reward hint above the HP bar
  if (boss.isUltra) {
    const pulse = Math.sin(boss.time * 0.1) * 0.5 + 0.5;
    ctx.font = '7px "Press Start 2P"'; ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255,215,0,${0.7 + pulse * 0.3})`;
    ctx.shadowBlur = 10 + pulse * 12; ctx.shadowColor = '#ffd700';
    ctx.fillText('★ ULTRA BOSS ★', 0, -58);
    ctx.font = '5px "Press Start 2P"';
    ctx.fillStyle = `rgba(255,102,136,${0.75 + pulse * 0.25})`;
    ctx.shadowBlur = 6; ctx.shadowColor = '#ff2255';
    ctx.fillText('\u2665 KILL = +1 LIFE', 0, -70);
    ctx.shadowBlur = 0;
  }

  // Attack warning labels
  if (boss.heavyAttackWindup > 0) {
    ctx.font = '6px "Press Start 2P"'; ctx.textAlign = 'center';
    ctx.fillStyle = '#ff4400'; ctx.shadowBlur = 8; ctx.shadowColor = '#ff0000';
    ctx.fillText('!! HEAVY !!', 0, -58); ctx.shadowBlur = 0;
  }
  if (boss.laserWindup > 0) {
    ctx.font = '6px "Press Start 2P"'; ctx.textAlign = 'center';
    ctx.fillStyle = '#00ffff'; ctx.shadowBlur = 8; ctx.shadowColor = '#00ffff';
    ctx.fillText('!! LASER !!', 0, -58); ctx.shadowBlur = 0;
  }
  if (boss.missileVolleyWindup > 0) {
    ctx.font = '6px "Press Start 2P"'; ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8800'; ctx.shadowBlur = 8; ctx.shadowColor = '#ff8800';
    ctx.fillText('!! VOLLEY !!', 0, -58); ctx.shadowBlur = 0;
  }
  if (boss.frostBreathWindup > 0) {
    ctx.font = '6px "Press Start 2P"'; ctx.textAlign = 'center';
    ctx.fillStyle = '#66ddff'; ctx.shadowBlur = 8; ctx.shadowColor = '#66ddff';
    ctx.fillText('!! FROST !!', 0, -58); ctx.shadowBlur = 0;
  }

  // Frost breath cone telegraph — a widening icy wedge below the boss while active
  if (boss.frostBreathActive > 0) {
    const t = 1 - boss.frostBreathActive / 26;
    const len = 40 + t * 260;
    const halfAngle = 0.28;
    ctx.save();
    ctx.globalAlpha = 0.35 + Math.sin(boss.time * 0.6) * 0.1;
    ctx.fillStyle = '#aaeeff';
    ctx.shadowBlur = 18;
    ctx.shadowColor = '#66ddff';
    ctx.beginPath();
    ctx.moveTo(0, 40);
    ctx.lineTo(Math.sin(-halfAngle) * len, 40 + Math.cos(-halfAngle) * len);
    ctx.lineTo(Math.sin(halfAngle) * len, 40 + Math.cos(halfAngle) * len);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

// ── Type 0: Hive Queen ── wide hull, wing pods, four corner turrets ────────
function drawHiveQueenHull(ctx: CanvasRenderingContext2D, boss: Boss, p: BossPalette) {
  if (boss.wingsActive) {
    ctx.fillStyle = p.hullDark;
    ctx.fillRect(-70, -10, 30, 20); ctx.fillRect(40, -10, 30, 20);
    ctx.fillStyle = p.hullLight;
    ctx.fillRect(-68, -8, 26, 16); ctx.fillRect(42, -8, 26, 16);
    ctx.fillStyle = p.turret;
    ctx.fillRect(-66, -6, 22, 12); ctx.fillRect(44, -6, 22, 12);
  }
  ctx.fillStyle = p.hullLight; ctx.fillRect(-40, -30, 80, 60);
  ctx.fillStyle = p.hullDark;  ctx.fillRect(-38, -28, 76, 56);
  ctx.fillStyle = p.turret;
  ctx.fillRect(-44, -36, 8, 12); ctx.fillRect(36, -36, 8, 12);
  ctx.fillRect(-44,  24, 8, 12); ctx.fillRect(36,  24, 8, 12);
}

// ── Type 1: Carapace Dreadnought ── wide armored hull, jagged spine ────────
function drawCarapaceHull(ctx: CanvasRenderingContext2D, boss: Boss, p: BossPalette) {
  if (boss.wingsActive) {
    ctx.fillStyle = p.hullDark;
    ctx.beginPath();
    ctx.moveTo(-40,-20); ctx.lineTo(-90,-4); ctx.lineTo(-90,10); ctx.lineTo(-40,8);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(40,-20); ctx.lineTo(90,-4); ctx.lineTo(90,10); ctx.lineTo(40,8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = p.hullLight;
    ctx.fillRect(-86,-2,20,8); ctx.fillRect(66,-2,20,8);
  }
  ctx.fillStyle = p.hullLight; ctx.fillRect(-48,-22,96,52);
  ctx.fillStyle = p.hullDark;  ctx.fillRect(-44,-18,88,44);
  ctx.fillStyle = p.hullLight;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i*12-4,-22); ctx.lineTo(i*12,-34); ctx.lineTo(i*12+4,-22);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = p.turret;
  ctx.fillRect(-30,18,10,14); ctx.fillRect(20,18,10,14);
}

// ── Type 2: Ion Serpent ── narrow segmented body, side fins ───────────────
function drawIonSerpentHull(ctx: CanvasRenderingContext2D, boss: Boss, p: BossPalette) {
  ctx.fillStyle = p.hullDark;
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(-14+i*2, -40-i*14, 28-i*4, 12);
  }
  if (boss.wingsActive) {
    ctx.fillStyle = p.hullLight;
    ctx.beginPath();
    ctx.moveTo(-30,-6); ctx.lineTo(-64,14); ctx.lineTo(-30,20); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(30,-6); ctx.lineTo(64,14); ctx.lineTo(30,20); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = p.hullLight; ctx.fillRect(-28,-26,56,52);
  ctx.fillStyle = p.hullDark;  ctx.fillRect(-24,-22,48,44);
  ctx.fillStyle = p.turret;
  ctx.fillRect(-34,-6,8,16); ctx.fillRect(26,-6,8,16);
}

// ── Type 3: Crystal Citadel ── wide flat fortress, corner spires, gem core ─
function drawCrystalCitadelHull(ctx: CanvasRenderingContext2D, boss: Boss, p: BossPalette) {
  if (boss.wingsActive) {
    ctx.fillStyle = p.hullDark;
    ctx.fillRect(-80,-6,38,20); ctx.fillRect(42,-6,38,20);
    ctx.fillStyle = p.hullLight;
    ctx.fillRect(-78,-4,34,16); ctx.fillRect(44,-4,34,16);
    // Crystal spires on wings
    ctx.fillStyle = p.turret;
    ctx.fillRect(-72,-14,8,10); ctx.fillRect(-60,-18,6,12);
    ctx.fillRect(64,-14,8,10); ctx.fillRect(54,-18,6,12);
  }
  // Main fortress body
  ctx.fillStyle = p.hullLight; ctx.fillRect(-44,-28,88,58);
  ctx.fillStyle = p.hullDark;  ctx.fillRect(-40,-24,80,50);
  // Corner spires
  ctx.fillStyle = p.hullLight;
  ctx.fillRect(-48,-38,10,12); ctx.fillRect(38,-38,10,12);
  ctx.fillRect(-48,26,10,12);  ctx.fillRect(38,26,10,12);
  // Central crystal gem
  ctx.fillStyle = p.hullLight;
  ctx.beginPath();
  ctx.moveTo(0,-20); ctx.lineTo(16,0); ctx.lineTo(0,16); ctx.lineTo(-16,0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = p.hullDark;
  ctx.beginPath();
  ctx.moveTo(0,-12); ctx.lineTo(8,0); ctx.lineTo(0,8); ctx.lineTo(-8,0);
  ctx.closePath(); ctx.fill();
  // Turret batteries
  ctx.fillStyle = p.turret;
  ctx.fillRect(-44,-6,6,12); ctx.fillRect(38,-6,6,12);
}

// ── Type 4: Void Reaper ── scythe wings, skull hull, reaching claws ────────
function drawVoidReaperHull(ctx: CanvasRenderingContext2D, boss: Boss, p: BossPalette) {
  if (boss.wingsActive) {
    // Scythe-curved wings
    ctx.fillStyle = p.hullDark;
    ctx.beginPath();
    ctx.moveTo(-30,-10); ctx.lineTo(-80,-40); ctx.lineTo(-90,20); ctx.lineTo(-30,20);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(30,-10); ctx.lineTo(80,-40); ctx.lineTo(90,20); ctx.lineTo(30,20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = p.hullLight;
    ctx.fillRect(-84,-6,20,10); ctx.fillRect(64,-6,20,10);
  }
  // Skull-like central hull
  ctx.fillStyle = p.hullLight; ctx.fillRect(-36,-32,72,62);
  ctx.fillStyle = p.hullDark;  ctx.fillRect(-30,-28,60,54);
  // Eye sockets
  ctx.fillStyle = '#000000';
  ctx.fillRect(-22,-16,18,14); ctx.fillRect(4,-16,18,14);
  ctx.fillStyle = p.glow;
  ctx.fillRect(-18,-12,10,6); ctx.fillRect(8,-12,10,6);
  // Lower jaw / mandibles
  ctx.fillStyle = p.hullLight;
  ctx.fillRect(-30,26,10,14); ctx.fillRect(20,26,10,14);
  // Forehead ridges
  ctx.fillStyle = p.turret;
  ctx.fillRect(-24,-36,10,8); ctx.fillRect(14,-36,10,8);
}

// ── Type 5: Iron Titan ── tall rectangular mech, shoulder turrets, heavy plating
function drawIronTitanHull(ctx: CanvasRenderingContext2D, boss: Boss, p: BossPalette) {
  if (boss.wingsActive) {
    // Rectangular shoulder pads
    ctx.fillStyle = p.hullDark;
    ctx.fillRect(-80,-16,38,30); ctx.fillRect(42,-16,38,30);
    ctx.fillStyle = p.hullLight;
    ctx.fillRect(-78,-14,34,26); ctx.fillRect(44,-14,34,26);
    // Shoulder gun ports
    ctx.fillStyle = p.turret;
    ctx.fillRect(-80,-12,6,8); ctx.fillRect(-80,0,6,8);
    ctx.fillRect(74,-12,6,8);  ctx.fillRect(74,0,6,8);
  }
  // Tall main hull
  ctx.fillStyle = p.hullLight; ctx.fillRect(-40,-34,80,68);
  ctx.fillStyle = p.hullDark;  ctx.fillRect(-36,-30,72,60);
  // Armor plating ribs
  ctx.fillStyle = p.hullLight;
  ctx.fillRect(-38,-10,76,4); ctx.fillRect(-38,8,76,4); ctx.fillRect(-38,24,76,4);
  // Head sensor block
  ctx.fillStyle = p.turret; ctx.fillRect(-20,-42,40,12);
  // Visor
  ctx.fillStyle = p.glow; ctx.fillRect(-16,-40,32,8);
  // Front cannon
  ctx.fillStyle = p.turret;
  ctx.fillRect(-14,30,10,18); ctx.fillRect(4,30,10,18);
}

// ── Type 6: Inferno Drake ── dragon silhouette, spread wings, horned head ──
function drawInfernoDrakeHull(ctx: CanvasRenderingContext2D, boss: Boss, p: BossPalette) {
  if (boss.wingsActive) {
    // Large dragon wings
    ctx.fillStyle = p.hullDark;
    ctx.beginPath();
    ctx.moveTo(-28,-10); ctx.lineTo(-90,-30); ctx.lineTo(-80,30); ctx.lineTo(-28,24);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(28,-10); ctx.lineTo(90,-30); ctx.lineTo(80,30); ctx.lineTo(28,24);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = p.hullLight;
    ctx.fillRect(-82,-4,20,16); ctx.fillRect(62,-4,20,16);
    // Wing spines
    ctx.fillStyle = p.turret;
    ctx.fillRect(-86,-14,4,18); ctx.fillRect(-78,-20,4,10); ctx.fillRect(-70,-18,4,10);
    ctx.fillRect(82,-14,4,18);  ctx.fillRect(74,-20,4,10);  ctx.fillRect(66,-18,4,10);
  }
  // Dragon body
  ctx.fillStyle = p.hullLight; ctx.fillRect(-34,-28,68,60);
  ctx.fillStyle = p.hullDark;  ctx.fillRect(-30,-24,60,52);
  // Neck
  ctx.fillStyle = p.hullLight; ctx.fillRect(-16,-44,32,18);
  // Head with horns
  ctx.fillRect(-20,-54,40,14);
  ctx.fillStyle = p.turret;
  ctx.fillRect(-22,-62,8,12);  // left horn
  ctx.fillRect(14,-62,8,12);   // right horn
  // Dragon eyes
  ctx.fillStyle = '#ffdd00'; ctx.fillRect(-14,-50,8,5); ctx.fillRect(6,-50,8,5);
  ctx.fillStyle = '#000'; ctx.fillRect(-12,-48,4,3); ctx.fillRect(8,-48,4,3);
  // Belly scales
  ctx.fillStyle = p.hullLight;
  ctx.fillRect(-18,-10,36,6); ctx.fillRect(-16,2,32,6); ctx.fillRect(-14,14,28,6);
  // Front claws
  ctx.fillStyle = p.turret;
  ctx.fillRect(-38,20,10,20); ctx.fillRect(28,20,10,20);
  ctx.fillRect(-40,36,4,8);   ctx.fillRect(-36,36,4,8); ctx.fillRect(-32,36,4,8);
  ctx.fillRect(28,36,4,8);    ctx.fillRect(32,36,4,8);  ctx.fillRect(36,36,4,8);
}
