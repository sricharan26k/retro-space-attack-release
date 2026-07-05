export type ExplosionType = 'small' | 'large' | 'boss' | 'supernova' | 'blackhole';

export interface Explosion {
  active: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  scale: number;
  type: ExplosionType;
}

export function createExplosion(): Explosion {
  return { active: false, x: 0, y: 0, life: 0, maxLife: 30, scale: 1, type: 'small' };
}

export function resetExplosion(e: Explosion, x: number, y: number, type: ExplosionType = 'small') {
  e.active = true;
  e.x = x;
  e.y = y;
  e.life = type === 'boss' ? 60 : type === 'supernova' ? 75 : type === 'blackhole' ? 90 : 30;
  e.maxLife = e.life;
  e.type = type;
  e.scale = type === 'supernova' ? 3.6 : type === 'blackhole' ? 2.8 : type === 'boss' ? 3 : (type === 'large' ? 1.5 : 1);
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export function createParticle(): Particle {
  return { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, color: '#fff', size: 2 };
}

export function resetParticle(p: Particle, x: number, y: number, vx: number, vy: number, life: number, color: string, size: number = 2) {
  p.active = true;
  p.x = x;
  p.y = y;
  p.vx = vx;
  p.vy = vy;
  p.life = life;
  p.maxLife = life;
  p.color = color;
  p.size = size;
}
