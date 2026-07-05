export interface Boss {
  active: boolean;
  isUltra: boolean;  // wave 10, 20, 30… — defeating grants +1 life
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  phase: number; // 1, 2, 3
  time: number;
  fireTimer: number;
  laserTimer: number;
  flashTimer: number;
  wingsActive: boolean;
  // Heavy attack system
  heavyFireTimer: number;
  heavyAttackWindup: number;
  // Phase 2: sweeping laser beam
  laserActive: boolean;
  laserAngle: number;       // current sweep angle (radians)
  laserWindup: number;      // countdown before laser starts sweeping
  laserSweepTimer: number;  // countdown during active sweep
  laserCooldown: number;    // cooldown between laser attacks
  // Phase 3: homing missile volley
  missileVolleyWindup: number;
  missileVolleyCooldown: number;
  // Visual/attack silhouette variant (0-2), tied to zone theme
  bossType: number;
  // Phase 2+: frost breath — a spreading cone of icy bolts that chills the
  // player's movement on hit (does not freeze the player, only slows it).
  frostBreathWindup: number;
  frostBreathCooldown: number;
  frostBreathActive: number; // frames remaining while the cone is firing
}

export function createBoss(wave: number, themeIdx: number = 0): Boss {
  // HP grows linearly up to wave 10, then tapers off to keep fights from
  // turning into endless HP-sponge wars as bullet DPS scaling can't keep up
  // with unbounded linear growth (see firePlayerWeapon damage scaling).
  // Bumped ~30% over the original curve so bosses last noticeably longer
  // and have time to cycle through all of their attack patterns.
  const cappedWave = Math.min(wave, 10);
  const overflowWave = Math.max(0, wave - 10);
  const hp = Math.round((650 + cappedWave * 130 + overflowWave * 52));
  return {
    active: false,
    isUltra: false,
    // One of 7 distinct boss silhouettes, cycling through theme groups
    bossType: Math.floor(themeIdx / 2) % 7,
    x: 390 / 2,
    y: -100,
    width: 120,
    height: 80,
    hp,
    maxHp: hp,
    phase: 1,
    time: 0,
    fireTimer: 0,
    laserTimer: 0,
    flashTimer: 0,
    wingsActive: true,
    heavyFireTimer: 300,
    heavyAttackWindup: 0,
    laserActive: false,
    laserAngle: Math.PI * 0.75,
    laserWindup: 0,
    laserSweepTimer: 0,
    laserCooldown: 420,
    missileVolleyWindup: 0,
    missileVolleyCooldown: 380,
    frostBreathWindup: 0,
    frostBreathCooldown: 300,
    frostBreathActive: 0,
  };
}

/**
 * Ultra boss — spawns every 10 waves. Roughly 3× the HP of an equivalent
 * regular boss, attacks sooner across all systems, and is visually distinct.
 * Defeating one grants the player +1 life; regular boss kills do NOT.
 */
export function createUltraBoss(wave: number, themeIdx: number = 0): Boss {
  const cappedWave = Math.min(wave, 20);
  const overflowWave = Math.max(0, wave - 20);
  // ~3× a same-wave regular boss; uses a steeper curve that plateaus later
  const hp = Math.round(2200 + cappedWave * 320 + overflowWave * 100);
  return {
    active: false,
    isUltra: true,
    bossType: Math.floor(themeIdx / 2) % 7,
    x: 390 / 2,
    y: -160,          // starts further off-screen — more dramatic descent
    width: 160,       // 33% wider than a regular boss
    height: 110,      // 37% taller
    hp,
    maxHp: hp,
    phase: 1,
    time: 0,
    fireTimer: 0,
    laserTimer: 0,
    flashTimer: 0,
    wingsActive: true,
    heavyFireTimer: 160,          // fires heavy attack sooner (regular: 300)
    heavyAttackWindup: 0,
    laserActive: false,
    laserAngle: Math.PI * 0.75,
    laserWindup: 0,
    laserSweepTimer: 0,
    laserCooldown: 200,           // shorter laser cooldown (regular: 420)
    missileVolleyWindup: 0,
    missileVolleyCooldown: 220,   // faster volley (regular: 380)
    frostBreathWindup: 0,
    frostBreathCooldown: 180,     // more frequent frost (regular: 300)
    frostBreathActive: 0,
  };
}
