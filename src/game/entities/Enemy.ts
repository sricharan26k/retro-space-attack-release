export interface Enemy {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  tier: number;
  active: boolean;
  isDiving: boolean;
  diveTargetX: number;
  diveTargetY: number;
  vx: number;
  vy: number;
  localX: number; // offset in formation
  localY: number;
  gridX: number;
  gridY: number;
  flashTimer: number;
  // Telegraph / attack
  diveWarningTimer: number; // >0 = warning phase before dive
  burstTimer: number;       // tier-3 burst: frames between shots
  burstCount: number;       // tier-3 burst: shots remaining
  // Miniboss: large standalone threat that appears alongside normal waves
  isMiniboss: boolean;
  // Entry animation: offsets that lerp to 0 as the enemy flies to its formation slot
  entryOffsetX: number;
  entryOffsetY: number;
  // Energy shield: must be depleted before hp damage applies. Renders as a
  // rotating ring; shieldFlashTimer gives a distinct hit-flash from hull hits.
  shieldHp: number;
  maxShieldHp: number;
  shieldFlashTimer: number;
  // Frost status: while > 0 the enemy is frozen in place — no movement,
  // no diving, no firing. Countdown ticks in updateEnemies.
  frozenTimer: number;
}

export function createEnemy(): Enemy {
  return {
    id: 0, x: 0, y: 0, width: 30, height: 30,
    hp: 1, maxHp: 1, tier: 1, active: false,
    isDiving: false, diveTargetX: 0, diveTargetY: 0,
    vx: 0, vy: 0, localX: 0, localY: 0,
    gridX: 0, gridY: 0, flashTimer: 0,
    diveWarningTimer: 0, burstTimer: 0, burstCount: 0,
    isMiniboss: false, entryOffsetX: 0, entryOffsetY: 0,
    shieldHp: 0, maxShieldHp: 0, shieldFlashTimer: 0,
    frozenTimer: 0,
  };
}

export function resetEnemy(
  enemy: Enemy,
  id: number, tier: number, hp: number,
  gridX: number, gridY: number, localX: number, localY: number,
  shieldHp: number = 0
) {
  enemy.id = id;
  enemy.tier = tier;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.gridX = gridX;
  enemy.gridY = gridY;
  enemy.localX = localX;
  enemy.localY = localY;

  if (tier === 1) { enemy.width = 24; enemy.height = 24; }
  else if (tier === 2) { enemy.width = 36; enemy.height = 30; }
  else { enemy.width = 40; enemy.height = 40; }

  enemy.active = true;
  enemy.isDiving = false;
  enemy.flashTimer = 0;
  enemy.diveWarningTimer = 0;
  enemy.burstTimer = 0;
  enemy.burstCount = 0;
  enemy.vx = 0;
  enemy.vy = 0;
  enemy.isMiniboss = false;
  enemy.entryOffsetX = 0;
  enemy.entryOffsetY = 0;
  enemy.shieldHp = shieldHp;
  enemy.maxShieldHp = shieldHp;
  enemy.shieldFlashTimer = 0;
  enemy.frozenTimer = 0;
}
