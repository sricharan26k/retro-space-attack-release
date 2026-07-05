import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../utils/constants';

export interface Player {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  isDead: boolean;
  fireTimer: number;
  skin: number;
  tilt: number;
  laserActive: boolean;
  laserTimer: number;
  missileActive: boolean;
  missileTimer: number;
  // Shield power-up
  shieldTimer: number;
  shieldActive: boolean;
  // Passive regen tracking
  noHitStreak: number;
  // Special weapon types (collected as power-ups)
  fireWeaponTimer: number;
  fireWeaponActive: boolean;
  lightningTimer: number;
  lightningActive: boolean;
  pulsarTimer: number;
  pulsarActive: boolean;
  teslaTimer: number;
  teslaActive: boolean;
  bombTimer: number;
  bombActive: boolean;
  nukeTimer: number;
  nukeActive: boolean;
  scatterTimer: number;
  scatterActive: boolean;
  vortexTimer: number;
  vortexActive: boolean;
  frostTimer: number;
  frostActive: boolean;
  // Per-weapon cooldowns so bomb/nuke fire slowly regardless of overall fire rate
  bombCooldown: number;
  nukeCooldown: number;
  // Cycles through active specials so each ray in a volley uses a different weapon
  weaponCycleIndex: number;
  // Chill debuff — applied by boss frost breath; slows player movement lerp
  chillTimer: number;
}

export function createPlayer(skin: number): Player {
  return {
    x: CANVAS_WIDTH / 2,
    y: CANVAS_HEIGHT - 100,
    targetX: CANVAS_WIDTH / 2,
    targetY: CANVAS_HEIGHT - 100,
    width: 30,
    height: 40,
    vx: 0,
    vy: 0,
    isDead: false,
    fireTimer: 0,
    skin,
    tilt: 0,
    laserActive: false,
    laserTimer: 0,
    missileActive: false,
    missileTimer: 0,
    shieldTimer: 0,
    shieldActive: false,
    noHitStreak: 0,
    fireWeaponTimer: 0,
    fireWeaponActive: false,
    lightningTimer: 0,
    lightningActive: false,
    pulsarTimer: 0,
    pulsarActive: false,
    teslaTimer: 0,
    teslaActive: false,
    bombTimer: 0,
    bombActive: false,
    nukeTimer: 0,
    nukeActive: false,
    scatterTimer: 0,
    scatterActive: false,
    vortexTimer: 0,
    vortexActive: false,
    frostTimer: 0,
    frostActive: false,
    bombCooldown: 0,
    nukeCooldown: 0,
    weaponCycleIndex: 0,
    chillTimer: 0,
  };
}
