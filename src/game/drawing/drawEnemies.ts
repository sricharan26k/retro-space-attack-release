import { Enemy } from '../entities/Enemy';

/** Returns 0-6 visual family index from the current theme index. */
function themeGroup(themeIndex: number): number {
  return Math.floor(themeIndex / 2) % 7;
}

/** Expands 3-digit hex shorthand to 6-digit form. */
function expandHex(hex: string): string {
  if (hex.length === 4) return '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
  return hex;
}

/** Blends two hex colors; t=0 returns a, t=1 returns b. */
function mixHex(a: string, b: string, t: number): string {
  const ah = expandHex(a), bh = expandHex(b);
  const ar = parseInt(ah.slice(1,3),16), ag = parseInt(ah.slice(3,5),16), ab = parseInt(ah.slice(5,7),16);
  const br = parseInt(bh.slice(1,3),16), bg = parseInt(bh.slice(3,5),16), bb = parseInt(bh.slice(5,7),16);
  const r = Math.round(ar+(br-ar)*t), g = Math.round(ag+(bg-ag)*t), bl = Math.round(ab+(bb-ab)*t);
  const h = (n: number) => n.toString(16).padStart(2,'0');
  return `#${h(r)}${h(g)}${h(bl)}`;
}

export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  enemy: Enemy,
  themeAccent: string = '#0f0',
  themeIndex: number = 0,
) {
  if (!enemy.active) return;

  ctx.save();
  ctx.translate(enemy.x, enemy.y);

  // Frozen: icy overlay tint, no flicker — enemy is locked in place
  if (enemy.frozenTimer > 0) {
    const pulse = 0.6 + Math.sin(enemy.frozenTimer * 0.25) * 0.15;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.shadowBlur = 12;
    ctx.shadowColor = '#88eeff';
    ctx.strokeStyle = '#aaf0ff';
    ctx.lineWidth = 1.5;
    const hw = (enemy.isMiniboss ? 20 : enemy.width / 2) + 4;
    const hh = (enemy.isMiniboss ? 20 : enemy.height / 2) + 4;
    // Crystal-shard frame around the frozen enemy
    ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
    ctx.beginPath();
    ctx.moveTo(-hw, -hh); ctx.lineTo(hw, hh);
    ctx.moveTo(hw, -hh); ctx.lineTo(-hw, hh);
    ctx.stroke();
    ctx.restore();
  }

  // Energy shield ring — scales down as shield HP depletes
  if (enemy.maxShieldHp > 0 && enemy.shieldHp > 0) {
    const pct = enemy.shieldHp / enemy.maxShieldHp;
    const r = (enemy.isMiniboss ? 20 : Math.max(enemy.width, enemy.height) / 2) + 6;
    ctx.save();
    ctx.globalAlpha = enemy.shieldFlashTimer > 0 ? 1 : 0.55 + pct * 0.3;
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#00ccff';
    ctx.strokeStyle = enemy.shieldFlashTimer > 0 ? '#ffffff' : '#33ccff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    ctx.stroke();
    ctx.globalAlpha *= 0.3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Miniboss: 2× scale + outer danger ring
  if (enemy.isMiniboss) {
    ctx.scale(2, 2);
    if (enemy.flashTimer <= 0) {
      ctx.shadowBlur = 24;
      ctx.shadowColor = '#ff0000';
      ctx.strokeStyle = '#ff4400';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  } else if (enemy.diveWarningTimer > 0) {
    const scale = 1 + (enemy.diveWarningTimer / 25) * 0.35;
    ctx.scale(scale, scale);
  }

  // Hit-flash
  if (enemy.flashTimer > 0) {
    ctx.fillStyle = '#fff';
    ctx.shadowBlur = 0;
    const hw = enemy.isMiniboss ? 20 : enemy.width / 2;
    const hh = enemy.isMiniboss ? 20 : enemy.height / 2;
    ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
    ctx.restore();
    return;
  }

  const group = themeGroup(themeIndex);
  switch (group) {
    case 0: drawGroupBugs(ctx, enemy, themeAccent); break;
    case 1: drawGroupCrystals(ctx, enemy, themeAccent); break;
    case 2: drawGroupSkulls(ctx, enemy, themeAccent); break;
    case 3: drawGroupMechs(ctx, enemy, themeAccent); break;
    case 4: drawGroupFauna(ctx, enemy, themeAccent); break;
    case 5: drawGroupPhantoms(ctx, enemy, themeAccent); break;
    case 6: drawGroupDrakes(ctx, enemy, themeAccent); break;
  }

  // HP bar for miniboss
  if (enemy.isMiniboss && enemy.maxHp > 0) {
    const barW = 28, barH = 3, pct = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#333';
    ctx.fillRect(-barW/2, 20, barW, barH);
    ctx.fillStyle = pct > 0.5 ? '#0f0' : pct > 0.25 ? '#ff0' : '#f00';
    ctx.fillRect(-barW/2, 20, barW * pct, barH);
  }

  ctx.restore();
}

// ── Group 0: Classic Alien Bugs (Deep Space / Nebula) ─────────────────────────
function drawGroupBugs(ctx: CanvasRenderingContext2D, enemy: Enemy, themeAccent: string) {
  if (enemy.tier === 1) {
    const glow = mixHex('#00ff44', themeAccent, 0.35);
    ctx.shadowBlur = 6; ctx.shadowColor = glow;
    ctx.fillStyle = glow;
    ctx.fillRect(-10, -4, 20, 8);
    ctx.fillRect(-6, -8, 4, 4); ctx.fillRect(2, -8, 4, 4);
    ctx.fillRect(-10, -12, 2, 6); ctx.fillRect(8, -12, 2, 6);
    ctx.fillRect(-14, -2, 4, 6); ctx.fillRect(10, -2, 4, 6);
    ctx.fillRect(-8, 4, 4, 4); ctx.fillRect(4, 4, 4, 4);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.fillRect(-6, -2, 4, 4); ctx.fillRect(2, -2, 4, 4);
    ctx.fillStyle = '#004422'; ctx.fillRect(-2, 0, 4, 2);
  } else if (enemy.tier === 2) {
    const glow = mixHex('#ff8800', themeAccent, 0.35);
    ctx.shadowBlur = 8; ctx.shadowColor = glow;
    ctx.fillStyle = '#441100';
    ctx.fillRect(-4, -8, 8, 16);
    ctx.fillStyle = glow;
    ctx.fillRect(-10, -4, 6, 8); ctx.fillRect(4, -4, 6, 8);
    ctx.fillRect(-16, -6, 6, 4); ctx.fillRect(10, -6, 6, 4);
    ctx.fillRect(-20, -8, 4, 4); ctx.fillRect(16, -8, 4, 4);
    ctx.shadowBlur = 0;
    ctx.fillStyle = glow;
    ctx.fillRect(-2, -6, 2, 2); ctx.fillRect(2, -6, 2, 2);
  } else {
    const glow = mixHex('#ff2222', themeAccent, 0.35);
    ctx.shadowBlur = 10; ctx.shadowColor = glow;
    ctx.fillStyle = glow; ctx.fillRect(-14, -14, 28, 28);
    ctx.fillStyle = '#220000'; ctx.fillRect(-12, -12, 24, 24);
    ctx.fillStyle = glow;
    ctx.fillRect(-8, 14, 4, 6); ctx.fillRect(4, 14, 4, 6);
    ctx.fillRect(-16, -8, 2, 16); ctx.fillRect(14, -8, 2, 16);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-4, -4, 8, 8);
  }
}

// ── Group 1: Crystal Entities (Amber Zone / Ice Sector) ───────────────────────
function drawGroupCrystals(ctx: CanvasRenderingContext2D, enemy: Enemy, themeAccent: string) {
  const glow = themeAccent;
  const dark = '#111122';
  ctx.shadowBlur = 6; ctx.shadowColor = glow;

  if (enemy.tier === 1) {
    // Diamond shard
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.moveTo(0, -14); ctx.lineTo(10, 0); ctx.lineTo(0, 10); ctx.lineTo(-10, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(5, 0); ctx.lineTo(0, 5); ctx.lineTo(-5, 0);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-2, -2, 4, 4);
    // Facet lines
    ctx.strokeStyle = glow; ctx.lineWidth = 1; ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(0, -14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(0, 10); ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (enemy.tier === 2) {
    // Hexagonal crystal
    ctx.fillStyle = glow;
    ctx.fillRect(-16, -4, 32, 8);  // main bar
    ctx.fillRect(-10, -12, 8, 8);  // upper-left spike
    ctx.fillRect(2, -12, 8, 8);    // upper-right spike
    ctx.fillRect(-8, 4, 6, 8);     // lower-left
    ctx.fillRect(2, 4, 6, 8);      // lower-right
    ctx.fillStyle = dark;
    ctx.fillRect(-8, -2, 16, 4);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-3, -3, 6, 6);
  } else {
    // Crystal fortress
    ctx.fillStyle = glow;
    ctx.fillRect(-14, -14, 28, 28);
    // Corner spires
    ctx.fillRect(-18, -20, 6, 8); ctx.fillRect(12, -20, 6, 8);
    ctx.fillRect(-18, 14, 6, 8);  ctx.fillRect(12, 14, 6, 8);
    ctx.fillStyle = dark;
    ctx.fillRect(-10, -10, 20, 20);
    ctx.shadowBlur = 0;
    // Inner gem
    ctx.fillStyle = glow; ctx.fillRect(-4, -4, 8, 8);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-2, -2, 4, 4);
  }
}

// ── Group 2: Void Skulls (Void Sector / Fire Zone) ────────────────────────────
function drawGroupSkulls(ctx: CanvasRenderingContext2D, enemy: Enemy, themeAccent: string) {
  const glow = themeAccent;
  const socket = '#000000';
  ctx.shadowBlur = 8; ctx.shadowColor = glow;

  if (enemy.tier === 1) {
    // Mini skull
    ctx.fillStyle = glow;
    ctx.fillRect(-8, -10, 16, 14);   // head
    ctx.fillRect(-10, -6, 4, 6);     // left temple
    ctx.fillRect(6, -6, 4, 6);       // right temple
    ctx.fillRect(-6, 4, 4, 6);       // jaw-left
    ctx.fillRect(2, 4, 4, 6);        // jaw-right
    ctx.shadowBlur = 0;
    ctx.fillStyle = socket;
    ctx.fillRect(-7, -6, 5, 4);      // left eye socket
    ctx.fillRect(2, -6, 5, 4);       // right eye socket
    ctx.fillStyle = '#ff4444';
    ctx.fillRect(-5, -4, 3, 2);      // left eye glow
    ctx.fillRect(4, -4, 3, 2);
  } else if (enemy.tier === 2) {
    // Winged demon skull
    ctx.fillStyle = glow;
    // Swept wings
    ctx.fillRect(-24, -8, 14, 6); ctx.fillRect(10, -8, 14, 6);
    ctx.fillRect(-22, -2, 12, 8); ctx.fillRect(10, -2, 12, 8);
    // Skull body
    ctx.fillRect(-8, -10, 16, 20);
    ctx.fillRect(-10, -6, 4, 6); ctx.fillRect(6, -6, 4, 6);
    ctx.shadowBlur = 0;
    ctx.fillStyle = socket;
    ctx.fillRect(-6, -6, 4, 4); ctx.fillRect(2, -6, 4, 4);
    ctx.fillStyle = '#ff4444';
    ctx.fillRect(-4, -4, 2, 2); ctx.fillRect(4, -4, 2, 2);
    ctx.fillStyle = glow;
    ctx.fillRect(-4, 6, 8, 4);   // jaw
  } else {
    // Demon lord — horns + big wings + skull
    ctx.fillStyle = glow;
    // Horns
    ctx.fillRect(-10, -22, 4, 12); ctx.fillRect(6, -22, 4, 12);
    ctx.fillRect(-12, -22, 4, 2); ctx.fillRect(8, -22, 4, 2);
    // Large wings
    ctx.fillRect(-28, -12, 18, 8); ctx.fillRect(10, -12, 18, 8);
    ctx.fillRect(-30, -4, 20, 12); ctx.fillRect(10, -4, 20, 12);
    // Skull body
    ctx.fillRect(-12, -14, 24, 28);
    ctx.fillRect(-14, -8, 4, 8); ctx.fillRect(10, -8, 4, 8);
    ctx.shadowBlur = 0;
    ctx.fillStyle = socket;
    ctx.fillRect(-9, -8, 6, 5); ctx.fillRect(3, -8, 6, 5);
    ctx.fillStyle = '#ff2222';
    ctx.fillRect(-7, -6, 4, 3); ctx.fillRect(5, -6, 4, 3);
    // Core
    ctx.fillStyle = '#ffaa00'; ctx.fillRect(-3, 2, 6, 8);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-1, 4, 3, 4);
  }
}

// ── Group 3: Battle Mechs (Azure Rift / Crimson Veil) ────────────────────────
function drawGroupMechs(ctx: CanvasRenderingContext2D, enemy: Enemy, themeAccent: string) {
  const glow = themeAccent;
  const dark = '#0a0a22';
  ctx.shadowBlur = 6; ctx.shadowColor = glow;

  if (enemy.tier === 1) {
    // Mini bot
    ctx.fillStyle = glow;
    ctx.fillRect(-1, -14, 2, 6);     // antenna shaft
    ctx.fillRect(-3, -16, 6, 4);     // antenna top
    ctx.fillRect(-8, -8, 16, 16);    // square body
    ctx.fillRect(-12, -4, 4, 6);     // left arm
    ctx.fillRect(8, -4, 4, 6);       // right arm
    ctx.fillRect(-6, 8, 4, 5);       // left leg
    ctx.fillRect(2, 8, 4, 5);        // right leg
    ctx.shadowBlur = 0;
    ctx.fillStyle = dark;
    ctx.fillRect(-5, -4, 4, 4); ctx.fillRect(1, -4, 4, 4);  // eye sockets
    ctx.fillStyle = glow;
    ctx.fillRect(-3, -2, 2, 2); ctx.fillRect(3, -2, 2, 2);  // eye lights
  } else if (enemy.tier === 2) {
    // Assault mech
    ctx.fillStyle = glow;
    ctx.fillRect(-14, -6, 28, 14);   // torso
    ctx.fillRect(-22, -8, 10, 8);    // left shoulder
    ctx.fillRect(12, -8, 10, 8);     // right shoulder
    ctx.fillRect(-26, -10, 4, 5);    // left cannon
    ctx.fillRect(22, -10, 4, 5);     // right cannon
    ctx.fillRect(-8, -12, 16, 6);    // head
    ctx.shadowBlur = 0;
    ctx.fillStyle = dark; ctx.fillRect(-10, -4, 20, 10);  // cockpit recess
    ctx.fillStyle = glow; ctx.fillRect(-8, -2, 16, 6);   // cockpit screen
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-4, -1, 8, 3);
  } else {
    // Siege walker
    ctx.fillStyle = glow;
    ctx.fillRect(-14, -14, 28, 28);  // main hull
    ctx.fillRect(-24, -14, 10, 14); ctx.fillRect(14, -14, 10, 14);  // shoulder pods
    // Turret ports
    ctx.fillRect(-28, -12, 4, 4); ctx.fillRect(-28, -4, 4, 4);
    ctx.fillRect(24, -12, 4, 4);  ctx.fillRect(24, -4, 4, 4);
    ctx.fillRect(-4, 14, 8, 8);   // front cannon
    ctx.shadowBlur = 0;
    ctx.fillStyle = dark; ctx.fillRect(-8, -8, 16, 14);
    ctx.fillStyle = glow; ctx.fillRect(-5, -6, 10, 10);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-2, -4, 5, 6);
  }
}

// ── Group 4: Space Fauna (Emerald Core / Solar Flare) ─────────────────────────
function drawGroupFauna(ctx: CanvasRenderingContext2D, enemy: Enemy, themeAccent: string) {
  const glow = themeAccent;
  const inner = mixHex(glow, '#000000', 0.5);
  ctx.shadowBlur = 6; ctx.shadowColor = glow;

  if (enemy.tier === 1) {
    // Jellyfish
    ctx.fillStyle = glow;
    ctx.fillRect(-8, -12, 16, 4);   // top of bell
    ctx.fillRect(-10, -8, 20, 10);  // bell cap
    // Tentacles
    ctx.fillRect(-8, 2, 4, 7);
    ctx.fillRect(-2, 2, 4, 9);
    ctx.fillRect(4, 2, 4, 7);
    ctx.shadowBlur = 0;
    ctx.fillStyle = inner; ctx.fillRect(-6, -6, 12, 6);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-3, -4, 6, 3);
  } else if (enemy.tier === 2) {
    // Squid
    ctx.fillStyle = glow;
    ctx.fillRect(-10, -12, 20, 14); // mantle
    ctx.fillRect(-8, 2, 16, 8);     // head
    ctx.fillRect(-14, -8, 4, 8);    // left fin
    ctx.fillRect(10, -8, 4, 8);     // right fin
    // Tentacles
    ctx.fillRect(-12, 10, 4, 9);
    ctx.fillRect(-6, 10, 4, 11);
    ctx.fillRect(0, 10, 4, 11);
    ctx.fillRect(8, 10, 4, 9);
    ctx.shadowBlur = 0;
    ctx.fillStyle = inner; ctx.fillRect(-6, -6, 12, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-5, -4, 4, 4); ctx.fillRect(1, -4, 4, 4);
  } else {
    // Leviathan
    ctx.fillStyle = glow;
    ctx.fillRect(-16, -12, 32, 26); // large body
    // Side appendages
    ctx.fillRect(-24, -6, 8, 6); ctx.fillRect(-24, 2, 8, 6);
    ctx.fillRect(16, -6, 8, 6);  ctx.fillRect(16, 2, 8, 6);
    // Bottom tentacles
    ctx.fillRect(-12, 14, 6, 9); ctx.fillRect(-4, 14, 6, 11); ctx.fillRect(6, 14, 6, 9);
    ctx.shadowBlur = 0;
    ctx.fillStyle = inner; ctx.fillRect(-10, -4, 20, 12);
    ctx.fillStyle = glow; ctx.fillRect(-6, 0, 12, 6);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-3, 1, 6, 3);
  }
}

// ── Group 5: Geometric Phantoms (Dark Matter / Hyper Gate) ───────────────────
function drawGroupPhantoms(ctx: CanvasRenderingContext2D, enemy: Enemy, themeAccent: string) {
  const glow = themeAccent;
  const dark = '#050510';
  ctx.shadowBlur = 6; ctx.shadowColor = glow;

  if (enemy.tier === 1) {
    // Triangle drone
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.moveTo(0, -14); ctx.lineTo(-12, 10); ctx.lineTo(12, 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(-6, 7); ctx.lineTo(6, 7);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = glow; ctx.fillRect(-2, -2, 4, 4);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-1, -1, 2, 2);
  } else if (enemy.tier === 2) {
    // Star / pinwheel
    ctx.fillStyle = glow;
    ctx.fillRect(-14, -4, 28, 8);   // horizontal bar
    ctx.fillRect(-4, -14, 8, 28);   // vertical bar
    // Diagonal tips
    ctx.fillRect(-11, -11, 5, 5);
    ctx.fillRect(6, -11, 5, 5);
    ctx.fillRect(-11, 6, 5, 5);
    ctx.fillRect(6, 6, 5, 5);
    ctx.shadowBlur = 0;
    ctx.fillStyle = dark; ctx.fillRect(-4, -4, 8, 8);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-2, -2, 4, 4);
  } else {
    // Polygon fortress
    ctx.fillStyle = glow;
    ctx.fillRect(-16, -6, 32, 12);
    ctx.fillRect(-6, -16, 12, 32);
    // Octagon corners
    ctx.fillRect(-12, -12, 8, 8); ctx.fillRect(4, -12, 8, 8);
    ctx.fillRect(-12, 4, 8, 8);   ctx.fillRect(4, 4, 8, 8);
    // Outer turret stubs
    ctx.fillRect(-22, -4, 6, 8); ctx.fillRect(16, -4, 6, 8);
    ctx.fillRect(-4, -22, 8, 6); ctx.fillRect(-4, 16, 8, 6);
    ctx.shadowBlur = 0;
    ctx.fillStyle = dark; ctx.fillRect(-6, -6, 12, 12);
    ctx.fillStyle = glow; ctx.fillRect(-3, -3, 6, 6);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-1, -1, 3, 3);
  }
}

// ── Group 6: Fire Drakes (Inferno Belt / Omega Deep) ─────────────────────────
function drawGroupDrakes(ctx: CanvasRenderingContext2D, enemy: Enemy, themeAccent: string) {
  const glow = themeAccent;
  const dark = '#1a0500';
  ctx.shadowBlur = 8; ctx.shadowColor = glow;

  if (enemy.tier === 1) {
    // Drake head
    ctx.fillStyle = glow;
    // Horns
    ctx.fillRect(-8, -18, 4, 10); ctx.fillRect(4, -18, 4, 10);
    // Head
    ctx.fillRect(-10, -8, 20, 14);
    // Snout
    ctx.fillRect(-8, 6, 10, 6);
    ctx.shadowBlur = 0;
    ctx.fillStyle = dark; ctx.fillRect(-4, 8, 6, 3);  // mouth
    ctx.fillStyle = '#ffdd00';
    ctx.fillRect(-6, -4, 4, 4); ctx.fillRect(2, -4, 4, 4);  // eyes
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-5, -3, 2, 2); ctx.fillRect(3, -3, 2, 2);
  } else if (enemy.tier === 2) {
    // Winged drake
    ctx.fillStyle = glow;
    // Wings (triangular)
    ctx.beginPath();
    ctx.moveTo(-12,-6); ctx.lineTo(-28,-14); ctx.lineTo(-26, 8); ctx.lineTo(-12, 8);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12,-6); ctx.lineTo(28,-14); ctx.lineTo(26, 8); ctx.lineTo(12, 8);
    ctx.closePath(); ctx.fill();
    // Body
    ctx.fillRect(-10, -12, 20, 22);
    // Neck/head
    ctx.fillRect(-6, -18, 12, 8);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffdd00';
    ctx.fillRect(-4, -15, 3, 3); ctx.fillRect(1, -15, 3, 3);
    ctx.fillStyle = dark; ctx.fillRect(-5, -4, 10, 10);
    ctx.fillStyle = '#ff8800'; ctx.fillRect(-3, -2, 6, 6);
  } else {
    // Elder drake
    ctx.fillStyle = glow;
    // Large swept wings
    ctx.beginPath();
    ctx.moveTo(-16,-8); ctx.lineTo(-38,-22); ctx.lineTo(-36,16); ctx.lineTo(-16,16);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(16,-8); ctx.lineTo(38,-22); ctx.lineTo(36,16); ctx.lineTo(16,16);
    ctx.closePath(); ctx.fill();
    // Large body
    ctx.fillRect(-14, -18, 28, 38);
    // Head with horns
    ctx.fillRect(-10, -26, 20, 10);
    ctx.fillRect(-12, -30, 4, 6); ctx.fillRect(8, -30, 4, 6);
    // Tail
    ctx.fillRect(-6, 20, 12, 8); ctx.fillRect(-4, 28, 8, 6);
    ctx.shadowBlur = 0;
    // Chest core
    ctx.fillStyle = dark; ctx.fillRect(-6, -4, 12, 14);
    ctx.fillStyle = '#ff8800'; ctx.fillRect(-4, -2, 8, 10);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-2, 0, 4, 6);
    // Eyes
    ctx.fillStyle = '#ffdd00';
    ctx.fillRect(-7, -22, 4, 4); ctx.fillRect(3, -22, 4, 4);
  }
}
