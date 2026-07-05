export type PowerUpType =
  | 'weapon_up'
  | 'missiles'
  | 'laser'
  | 'fire'        // wide spread of fireballs — rapid, moderate damage
  | 'lightning'   // focused chaining bolts — chains splash to nearby enemies
  | 'pulsar'      // expanding energy rings — slow, very high damage, pierces
  | 'tesla'       // supercharged wide arc — chains to 4 enemies at 80%
  | 'bomb'        // slow explosive — area blast 90px on impact
  | 'nuke'        // massive slow warhead — 220px screen-clearing blast
  | 'scatter'     // shotgun cone — 9 pellets per ray slot
  | 'vortex'      // spiraling orbs — curve outward as they travel
  | 'frost'       // icy bolts — freeze enemies in place for a few seconds on hit
  | 'weapon_down'
  | 'health_pack' // +25 HP, green cross
  | 'shield'      // 4s invincibility, cyan ring
  | 'score_bonus' // high-value score drop, gold
  | 'screen_nuke'; // rare — floats down the left edge, instantly clears the screen on pickup

export interface PowerUp {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  type: PowerUpType;
  radius: number;
  time: number;
}

export function createPowerUp(): PowerUp {
  return { active: false, x: 0, y: 0, vy: 1, type: 'weapon_up', radius: 15, time: 0 };
}

export function resetPowerUp(p: PowerUp, x: number, y: number, type: PowerUpType) {
  p.active = true;
  p.x = x;
  p.y = y;
  p.vy = type === 'screen_nuke' ? 0.7 : 1.5;
  p.type = type;
  p.time = 0;
  p.radius = type === 'screen_nuke' ? 20 : 15;
}
