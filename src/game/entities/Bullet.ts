export type WeaponType = 'plasma' | 'fire' | 'lightning' | 'pulsar' | 'tesla' | 'bomb' | 'nuke' | 'scatter' | 'vortex' | 'frost';

export interface Bullet {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  isEnemy: boolean;
  damage: number;
  isHoming: boolean; // boss-fired homing bullets
  weaponType: WeaponType;
  age: number; // frames alive — used for pulsar ring growth / visual flicker
  spawnY: number; // Y position at creation — used to measure travel distance
}

export function createBullet(): Bullet {
  return {
    active: false, x: 0, y: 0, vx: 0, vy: 0,
    width: 4, height: 12, isEnemy: false, damage: 1, isHoming: false,
    weaponType: 'plasma', age: 0, spawnY: 0,
  };
}

export function resetBullet(
  b: Bullet, x: number, y: number, vx: number, vy: number,
  isEnemy: boolean, damage: number = 1, isHoming: boolean = false
) {
  b.active = true;
  b.x = x;
  b.y = y;
  b.vx = vx;
  b.vy = vy;
  b.isEnemy = isEnemy;
  b.width  = isEnemy ? 6 : 4;
  b.height = isEnemy ? 12 : 16;
  b.damage = damage;
  b.isHoming = isHoming;
  b.weaponType = 'plasma';
  b.age = 0;
  b.spawnY = y; // record spawn position for travel-distance capping
}

export interface Missile {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetId: number | null; // enemy id
  life: number;
}

export function createMissile(): Missile {
  return { active: false, x: 0, y: 0, vx: 0, vy: 0, targetId: null, life: 0 };
}

export function resetMissile(m: Missile, x: number, y: number) {
  m.active = true;
  m.x = x;
  m.y = y;
  m.vx = (Math.random() - 0.5) * 4;
  m.vy = -Math.random() * 2 - 2;
  m.targetId = null;
  m.life = 120;
}
