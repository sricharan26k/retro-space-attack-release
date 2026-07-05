import { Player, createPlayer } from './entities/Player';
import { Enemy, createEnemy, resetEnemy } from './entities/Enemy';
import { EnemyFormation, createFormation } from './entities/EnemyFormation';
import { Boss, createBoss, createUltraBoss } from './entities/Boss';
import { Bullet, Missile, createBullet, resetBullet, createMissile, resetMissile } from './entities/Bullet';
import { PowerUp, createPowerUp, resetPowerUp, PowerUpType } from './entities/PowerUp';
import { Explosion, Particle, createExplosion, resetExplosion, createParticle, resetParticle } from './entities/Explosion';
import { ObjectPool } from './pools/ObjectPool';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PLAYER_SPEED, BULLET_SPEED, ENEMY_BULLET_SPEED } from './utils/constants';
import { rectIntersect, circleIntersect, rectCircleIntersect } from './utils/collision';
import { BackgroundRenderer } from './drawing/drawBackground';
import { AudioManager } from './audio/AudioManager';

export interface WarningMarker {
  x: number; y: number;
  life: number; maxLife: number;
  type: 'dive' | 'boss';
}

interface ShapeEntry {
  lx: number; // centered x offset
  ly: number; // y offset from top
  tier: number;
  gridX: number;
  gridY: number;
}

// Theme advances every THEME_SCORE_INTERVAL points, on main-boss kill, and on wave clear.
const THEME_SCORE_INTERVAL = 50000;

export class GameEngine {
  onStateChange: (state: Partial<any>) => void;
  onGameOver: () => void;

  private timeoutIds: ReturnType<typeof setTimeout>[] = [];
  private disposed = false;

  bulletPool   = new ObjectPool<Bullet>(createBullet, resetBullet, 400);
  missilePool  = new ObjectPool<Missile>(createMissile, resetMissile, 50);
  enemyPool    = new ObjectPool<Enemy>(createEnemy, resetEnemy, 200);
  powerUpPool  = new ObjectPool<PowerUp>(createPowerUp, resetPowerUp, 10);
  explosionPool = new ObjectPool<Explosion>(createExplosion, resetExplosion, 80);
  particlePool  = new ObjectPool<Particle>(createParticle, resetParticle, 600);

  player: Player;
  formation = createFormation();
  enemies: Enemy[] = [];
  boss = createBoss(1);
  bullets: Bullet[] = [];
  missiles: Missile[] = [];
  powerUps: PowerUp[] = [];
  explosions: Explosion[] = [];
  particles: Particle[] = [];

  time = 0;
  wave = 1;
  score = 0;
  weaponLevel = 3; // start at level 3 — triple spread, aggressive from frame one
  hp = 100;
  lives = 3;
  maxLives = 5;
  nextWaveTimer = 0;
  screenFlash = 0;

  // Expanding shockwave rings spawned by bomb/nuke detonations
  blastRings: Array<{ x: number; y: number; life: number; maxLife: number; maxRadius: number; color: string }> = [];

  // Score popups, screen shake, combo
  scorePopups: Array<{x:number; y:number; value:number; life:number; maxLife:number}> = [];
  shakeIntensity = 0;
  shakeX = 0;
  shakeY = 0;
  combo = 0;
  comboTimer = 0;
  comboMultiplier = 1;

  // Pity counter: guarantees a drop periodically instead of relying on pure chance,
  // so drops feel consistent rather than "very random" streaks of nothing/clusters.
  private killsSincePowerUp = 0;

  // Screen-nuke: rare floating power-up that drifts down the left edge and
  // instantly clears the screen when collected. Spawns on its own timer.
  private screenNukeTimer = 900; // first one available ~15s in

  triggerScreenNuke() {
    AudioManager.play('explosion_boss');
    this.screenFlash = 1;
    this.shakeIntensity = 20;
    this.blastRings.push({ x: this.player.x, y: this.player.y, life: 30, maxLife: 30, maxRadius: 900, color: '#00ff44' });
    this.spawnParticleBurst(this.player.x, this.player.y, 30, ['#00ff44', '#ffff00', '#ffffff', '#88ffff']);

    if (this.boss.active) {
      this.damageBoss(this.boss.hp * 0.35);
      this.spawnExplosion(this.boss.x, this.boss.y, 'boss');
    }
    for (const e of this.enemies) {
      if (!e.active) continue;
      this.damageEnemy(e, e.hp);
    }
    for (const b of this.bullets) {
      if (b.isEnemy) { b.active = false; }
    }
    this.themeAnnouncement = { text: '☢ SCREEN NUKE ☢', life: 90, maxLife: 90 };
  }

  // Warning markers (dive telegraphs, boss heavy attack windups)
  warnMarkers: WarningMarker[] = [];

  // Theme announcement banner
  themeAnnouncement: { text: string; life: number; maxLife: number } | null = null;

  // Mid-wave reinforcement
  private reinforcementSent = false;
  private reinforcementSent2 = false; // second trigger at 15% for wave >= 5
  private waveEnemyCount = 0;

  // Overlapping wave: flag set when the next formation has already been spawned
  // mid-wave (at 40% remaining) so we don't double-spawn on full clear.
  private overlappingSpawned = false;

  // Stall watchdog: counts frames where there are no active enemies and no boss.
  // If this exceeds 300 frames (~5s at 60fps) the game force-starts the next wave,
  // ensuring enemies always spawn no matter how deep the score gets.
  private stallTimer = 0;

  // Touch-to-fire: ship only fires while the player's finger is on the screen.
  isTouching = false;

  // Idle watchdog: counts frames with no touch input. After 10s (600 frames at 60fps)
  // all lives are drained and the game ends — keeps lazy players engaged.
  private idleTimer = 0;

  // Formation shape selection — no-repeat tracking
  private lastShapeName = '';

  // Score-driven theme tracking
  private currentThemeIdx = 0;
  // Tracks how many 50k-score milestones have already triggered a theme advance
  private scoreThemeLevel = 0;

  // Frame-counted queue for staggered explosions (replaces setTimeout so it
  // pauses correctly with the rest of the game loop)
  private pendingExplosions: Array<{ delay: number; x: number; y: number; type: 'small' | 'large' | 'boss' | 'supernova' | 'blackhole' }> = [];

  bgRenderer = new BackgroundRenderer();

  constructor(skin: number, onStateChange: (state: any) => void, onGameOver: () => void) {
    this.player = createPlayer(skin);
    this.onStateChange = onStateChange;
    this.onGameOver = onGameOver;
    this.startWave(1);
  }

  setPointerTarget(x: number, y: number) {
    this.player.targetX = Math.max(
      this.player.width / 2,
      Math.min(CANVAS_WIDTH - this.player.width / 2, x)
    );
    this.player.targetY = Math.max(
      this.player.height / 2,
      Math.min(CANVAS_HEIGHT - this.player.height / 2, y)
    );
    // Any touch/move activity resets the idle timer
    this.idleTimer = 0;
  }

  setTouching(touching: boolean) {
    this.isTouching = touching;
    if (touching) this.idleTimer = 0;
  }

  // ─── Main loop ───────────────────────────────────────────────────────────────

  update() {
    this.time++;
    this.bgRenderer.update();

    if (this.screenFlash > 0) this.screenFlash -= 0.05;

    // Decay screen shake
    if (this.shakeIntensity > 0) {
      this.shakeIntensity *= 0.85;
      this.shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      this.shakeY = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      if (this.shakeIntensity < 0.5) { this.shakeIntensity = 0; this.shakeX = 0; this.shakeY = 0; }
    }

    // Decay combo
    if (this.comboTimer > 0) {
      this.comboTimer--;
      if (this.comboTimer === 0) {
        this.combo = 0;
        this.comboMultiplier = 1;
        this.onStateChange({ combo: this.combo, comboMultiplier: this.comboMultiplier });
      }
    }

    // Age score popups
    for (let i = this.scorePopups.length - 1; i >= 0; i--) {
      this.scorePopups[i].life--;
      this.scorePopups[i].y -= 1;
      if (this.scorePopups[i].life <= 0) this.scorePopups.splice(i, 1);
    }

    // Age warning markers
    for (let i = this.warnMarkers.length - 1; i >= 0; i--) {
      this.warnMarkers[i].life--;
      if (this.warnMarkers[i].life <= 0) this.warnMarkers.splice(i, 1);
    }

    // Age theme announcement
    if (this.themeAnnouncement) {
      this.themeAnnouncement.life--;
      if (this.themeAnnouncement.life <= 0) this.themeAnnouncement = null;
    }

    this.updatePendingExplosions();

    // Idle watchdog: 10 seconds (600 frames at 60fps) of no touch input → game over.
    // Timer only advances when NOT touching — holding a finger down keeps it at 0.
    if (!this.player.isDead) {
      if (this.isTouching) {
        this.idleTimer = 0; // actively touching → never idle
      } else {
        this.idleTimer++;
        if (this.idleTimer >= 600) {
          this.idleTimer = 0;
          // Drain remaining lives — triggers normal game-over sequence
          this.lives = 1;
          this.damagePlayer(100);
        }
      }
    }

    this.updatePlayer();
    this.updateBullets();
    this.updateMissiles();

    if (this.boss.active) {
      this.updateBoss();
    } else {
      this.updateFormation();
      this.updateEnemies();
    }

    this.updatePowerUps();
    this.updateEffects();
    this.checkCollisions();
    this.flushDeadEnemies();

    // Mid-wave reinforcement: first trigger at 45% cleared
    if (!this.boss.active && !this.reinforcementSent && this.waveEnemyCount > 5) {
      const active = this.enemies.filter(e => e.active).length;
      if (active > 0 && active <= Math.floor(this.waveEnemyCount * 0.45)) {
        this.reinforcementSent = true;
        this.spawnReinforcement();
      }
    }
    // Second reinforcement at 15% remaining for wave >= 5 — keeps pressure from dropping before boss
    if (!this.boss.active && !this.reinforcementSent2 && this.wave >= 5 && this.waveEnemyCount > 5) {
      const active = this.enemies.filter(e => e.active).length;
      if (active > 0 && active <= Math.floor(this.waveEnemyCount * 0.15)) {
        this.reinforcementSent2 = true;
        this.spawnReinforcement();
      }
    }

    // ── Overlapping wave: when 40% of the formation remains, spawn the next
    // wave on top so the screen is never empty.  Wave counter advances immediately.
    if (!this.boss.active && !this.overlappingSpawned && this.waveEnemyCount > 5) {
      const active = this.enemies.filter(e => e.active).length;
      if (active > 0 && active <= Math.ceil(this.waveEnemyCount * 0.40)) {
        this.overlappingSpawned = true;
        this.wave++;
        this.onStateChange({ wave: this.wave });
        this.spawnFormationOnly(this.wave);
      }
    }

    // Wave-clear: very short pause, then either startWave (if overlap didn't fire)
    // or just reset overlap flag so the next cycle can trigger properly.
    if (!this.boss.active && this.enemies.filter(e => e.active).length === 0 && this.nextWaveTimer === 0) {
      this.nextWaveTimer = this.overlappingSpawned ? 1 : 15;
    }
    if (this.nextWaveTimer > 0) {
      this.nextWaveTimer--;
      if (this.nextWaveTimer === 0) {
        if (this.overlappingSpawned) {
          // Overlap already advanced wave + spawned formation; just reset the flag
          this.overlappingSpawned = false;
        } else {
          this.wave++;
          this.onStateChange({ wave: this.wave });
          this.startWave(this.wave);
        }
      }
    }

    // ── Stall watchdog ────────────────────────────────────────────────────────
    // If there are no active enemies AND no boss for an extended period the wave
    // system has silently stalled (edge-case at high scores).  Force the next
    // wave so enemies never stop spawning, regardless of score.
    const noTargets = !this.boss.active && this.enemies.filter(e => e.active).length === 0;
    if (noTargets && this.nextWaveTimer === 0) {
      this.stallTimer++;
      if (this.stallTimer >= 300) {
        this.stallTimer = 0;
        this.overlappingSpawned = false;
        this.wave++;
        this.onStateChange({ wave: this.wave });
        this.startWave(this.wave);
      }
    } else {
      this.stallTimer = 0;
    }
  }

  dispose() {
    this.disposed = true;
    for (const id of this.timeoutIds) clearTimeout(id);
    this.timeoutIds = [];
  }

  private scheduleTimeout(fn: () => void, ms: number) {
    const id = setTimeout(() => { if (!this.disposed) fn(); }, ms);
    this.timeoutIds.push(id);
  }

  /** Ticks the frame-counted staggered-explosion queue (paused along with the rest of update()). */
  private updatePendingExplosions() {
    for (let i = this.pendingExplosions.length - 1; i >= 0; i--) {
      const p = this.pendingExplosions[i];
      p.delay--;
      if (p.delay <= 0) {
        this.spawnExplosion(p.x, p.y, p.type);
        this.pendingExplosions.splice(i, 1);
      }
    }
  }

  private flushDeadEnemies() {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active) {
        this.enemyPool.release(e);
        this.enemies.splice(i, 1);
      }
    }
  }

  // ─── Wave setup ──────────────────────────────────────────────────────────────

  startWave(w: number) {
    this.bullets.forEach(b => { if (b.active) { b.active = false; this.bulletPool.release(b); } });
    this.bullets = [];

    this.enemies.forEach(e => { e.active = false; this.enemyPool.release(e); });
    this.enemies = [];

    this.reinforcementSent = false;
    this.reinforcementSent2 = false;
    this.waveEnemyCount = 0;
    // Reset per-weapon cooldowns so bomb/nuke are immediately ready at wave start
    this.player.bombCooldown = 0;
    this.player.nukeCooldown = 0;

    if (w % 5 === 0) {
      // Flash the screen on boss spawn for impact
      this.screenFlash = 0.5;
      this.shakeIntensity = 10;
      if (w % 10 === 0) {
        // Ultra boss — every 10 waves; defeating grants +1 life
        this.boss = createUltraBoss(w, this.currentThemeIdx);
        this.themeAnnouncement = { text: '⚡ ULTRA BOSS ⚡', life: 240, maxLife: 240 };
      } else {
        this.boss = createBoss(w, this.currentThemeIdx);
      }
      this.boss.active = true;
      AudioManager.play('boss_alarm');
      this.onStateChange({ isUltraBoss: this.boss.isUltra });
    } else {
      const hpScale = 1 + Math.floor(w / 4);
      const shape = this.buildWaveShape(w);

      // Normalise lx so the minimum is 0 (formation x is the left-edge anchor)
      const lxValues = shape.map(s => s.lx);
      const minLx = Math.min(...lxValues);
      const maxLx = Math.max(...lxValues);
      const maxLy = Math.max(...shape.map(s => s.ly));

      const formW = maxLx - minLx + 50;
      const formH = maxLy + 50;

      // Pick a dramatic entry pattern — all are available from wave 1
      const allEntryPatterns: EnemyFormation['entryPattern'][] = [
        'blitz', 'converge', 'pincer', 'cascade', 'drop', 'side-sweep', 'split', 'spiral',
        'side-left', 'side-right', 'side-both',
      ];
      const entryPattern = allEntryPatterns[Math.floor(Math.random() * allEntryPatterns.length)];

      // Side-entry patterns: formation locks at its settled Y immediately;
      // enemies fly in from off-screen sides via their entryOffsetX lerp.
      const isSideEntry = entryPattern === 'side-left' || entryPattern === 'side-right' || entryPattern === 'side-both';

      this.formation.active = true;
      this.formation.width  = formW;
      this.formation.height = formH;
      const fromLeft = Math.random() < 0.5;
      this.formation.x      = entryPattern === 'side-sweep'
        ? (fromLeft ? -formW - 10 : CANVAS_WIDTH + 10)
        : CANVAS_WIDTH / 2 - formW / 2;
      this.formation.y      = isSideEntry ? 50 : -formH - 50;
      this.formation.time   = 0;
      this.formation.fireTimer = Math.max(60, 220 - w * 22);
      this.formation.rows   = Math.max(...shape.map(s => s.gridY)) + 1;
      this.formation.cols   = Math.max(...shape.map(s => s.gridX)) + 1;
      this.formation.entryPattern = entryPattern;
      this.formation.entryPhase   = 0;
      this.formation.entryStartX  = fromLeft ? -formW - 10 : CANVAS_WIDTH + 10;

      let id = 1;
      for (const s of shape) {
        const localX = s.lx - minLx;
        const hp = this.tierHp(s.tier, hpScale);
        const e = this.enemyPool.acquire(id++, s.tier, hp, s.gridX, s.gridY, localX, s.ly, this.shieldHpFor(s.tier, w, hp));
        e.x = this.formation.x + e.localX + e.width / 2;
        e.y = this.formation.y + e.localY + e.height / 2;
        this.enemies.push(e);
      }
      this.initEntryOffsets(entryPattern, this.enemies);
      this.waveEnemyCount = this.enemies.length;

      // Miniboss: spawn alongside every even non-boss wave (waves 2, 4, 6, 8…)
      if (this.shouldSpawnMiniboss(w)) {
        this.spawnMiniboss(w);
        this.waveEnemyCount = this.enemies.length;
      }
    }
  }

  /** Scales base HP by tier so tougher-looking enemies actually take more hits. */
  private tierHp(tier: number, hpScale: number): number {
    if (tier === 1) return hpScale;
    if (tier === 2) return hpScale * 2;
    return hpScale * 4;
  }

  /**
   * Rolls a shield HP amount for a spawning enemy. Only tier 2/3 enemies
   * starting from wave 3 can roll a shield, with odds and shield strength
   * both scaling with wave number so shields stay a late-game challenge
   * rather than an early-wave annoyance.
   */
  private shieldHpFor(tier: number, w: number, hp: number): number {
    if (tier === 1 || w < 3) return 0;
    const chance = Math.min(0.45, (w - 2) * 0.05) * (tier === 3 ? 1.4 : 1);
    if (Math.random() >= chance) return 0;
    return Math.round(hp * 0.75);
  }

  /** Weighted random shape selection — no repeats, elite gated behind wave 4. */
  private buildWaveShape(w: number): ShapeEntry[] {
    type ShapeWeight = { name: string; weight: number };
    const candidates: ShapeWeight[] = [
      { name: 'grid',         weight: 2 },
      { name: 'v',            weight: 2 },
      { name: 'pods',         weight: 2 },
      { name: 'diamond',      weight: 2 },
      { name: 'swarm',        weight: 2 },
      { name: 'arrow',        weight: 3 },
      { name: 'honeycomb',    weight: 3 },
      { name: 'eagle',        weight: 3 },
      { name: 'cross',        weight: 2 },
      { name: 'claw',         weight: 2 },
      { name: 'skull',        weight: w >= 3 ? 3 : 0 },
      { name: 'elite',        weight: w >= 4 ? 2 : 0 },
      { name: 'elite_swarm',     weight: w >= 8  ? 2 : 0 },
      { name: 'twin_pods_swarm', weight: w >= 10 ? 2 : 0 },
    ].filter(s => s.weight > 0);

    // Exclude the same shape as the previous wave
    const eligible = candidates.filter(s => s.name !== this.lastShapeName);
    const pool = eligible.length > 0 ? eligible : candidates;

    const total = pool.reduce((sum, s) => sum + s.weight, 0);
    let roll = Math.random() * total;
    let name = pool[pool.length - 1].name;
    for (const s of pool) { roll -= s.weight; if (roll <= 0) { name = s.name; break; } }
    this.lastShapeName = name;
    const entries: ShapeEntry[] = [];

    switch (name) {
      // ── Rectangular grid (scaled by wave — wider + taller at higher waves) ──
      case 'grid':
      default: {
        const cols = Math.min(12, 5 + Math.floor(w / 2));
        const rows = Math.min(8, 3 + Math.floor(w / 3));
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            entries.push({
              lx: (c - (cols - 1) / 2) * 44,
              ly: r * 40,
              tier: r === 0 ? 3 : r < 2 ? 2 : 1,
              gridX: c, gridY: r,
            });
          }
        }
        break;
      }
      // ── V-formation: wide top row tapers to a point ──
      case 'v': {
        const counts = [7, 5, 3, 1];
        counts.forEach((count, row) => {
          for (let i = 0; i < count; i++) {
            entries.push({
              lx: (i - (count - 1) / 2) * 44,
              ly: row * 42,
              tier: row >= 2 ? 3 : row === 1 ? 2 : 1,
              gridX: i, gridY: row,
            });
          }
        });
        break;
      }
      // ── Two side pods: left cluster + right cluster ──
      case 'pods': {
        const PODS = 3; // rows per pod
        const PODC = 3; // cols per pod
        for (let r = 0; r < PODS; r++) {
          for (let c = 0; c < PODC; c++) {
            entries.push({ lx: c * 42 - 95, ly: r * 40, tier: r === 0 ? 3 : 2, gridX: c,         gridY: r });
            entries.push({ lx: c * 42 + 15, ly: r * 40, tier: r === 0 ? 3 : 2, gridX: c + PODC, gridY: r });
          }
        }
        break;
      }
      // ── Diamond: widths 1-3-5-3-1, tier by ring ──
      case 'diamond': {
        const widths = [1, 3, 5, 3, 1];
        widths.forEach((w, row) => {
          for (let i = 0; i < w; i++) {
            const tier = (row === 0 || row === 4) ? 3 : (row === 1 || row === 3) ? 2 : 1;
            entries.push({ lx: (i - (w - 1) / 2) * 44, ly: row * 38, tier, gridX: i, gridY: row });
          }
        });
        break;
      }
      // ── Swarm: two wide rows of fast tier-1 flankers ──
      case 'swarm': {
        for (let i = 0; i < 9; i++) entries.push({ lx: (i - 4) * 38, ly: 0,  tier: 1, gridX: i, gridY: 0 });
        for (let i = 0; i < 7; i++) entries.push({ lx: (i - 3) * 38, ly: 36, tier: 1, gridX: i, gridY: 1 });
        break;
      }
      // ── Elite: small group of tough tier-3 enemies ──
      case 'elite': {
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 4; c++) {
            entries.push({ lx: (c - 1.5) * 52, ly: r * 52, tier: 3, gridX: c, gridY: r });
          }
        }
        break;
      }
      // ── Hybrid: tough tier-3 core escorted by a tier-1 swarm perimeter ──
      case 'elite_swarm': {
        // Swarm perimeter row above the core
        for (let i = 0; i < 9; i++) entries.push({ lx: (i - 4) * 40, ly: 0, tier: 1, gridX: i, gridY: 0 });
        // 2x2 elite core
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 2; c++) {
            entries.push({ lx: (c - 0.5) * 52, ly: r * 48 + 44, tier: 3, gridX: c + 2, gridY: r + 1 });
          }
        }
        // Swarm perimeter row below the core
        for (let i = 0; i < 7; i++) entries.push({ lx: (i - 3) * 40, ly: 148, tier: 1, gridX: i, gridY: 4 });
        break;
      }
      // ── Hybrid: two side pods flanking a tier-1 swarm through the middle ──
      case 'twin_pods_swarm': {
        const PODS = 2, PODC = 2;
        for (let r = 0; r < PODS; r++) {
          for (let c = 0; c < PODC; c++) {
            entries.push({ lx: c * 40 - 150, ly: r * 40, tier: 2, gridX: c,         gridY: r });
            entries.push({ lx: c * 40 + 110, ly: r * 40, tier: 2, gridX: c + PODC, gridY: r });
          }
        }
        for (let i = 0; i < 5; i++) entries.push({ lx: (i - 2) * 34, ly: 24, tier: 1, gridX: i + 10, gridY: 0 });
        break;
      }

      // ── Arrow: downward-pointing arrowhead — tip at bottom aims at player ──
      case 'arrow': {
        const rowCounts = [9, 7, 5, 3, 1];
        rowCounts.forEach((count, row) => {
          const tier = row === rowCounts.length - 1 ? 3 : row <= 1 ? 1 : 2;
          for (let i = 0; i < count; i++) {
            entries.push({ lx: (i - (count - 1) / 2) * 46, ly: row * 44, tier, gridX: i, gridY: row });
          }
        });
        break;
      }

      // ── Honeycomb: offset hex rows, inner enemies are toughest ──
      case 'honeycomb': {
        const xSpacing = 46, ySpacing = 40;
        for (let row = 0; row < 4; row++) {
          const isEven = row % 2 === 0;
          const cols   = isEven ? 7 : 6;
          const xShift = isEven ? 0 : xSpacing / 2;
          for (let c = 0; c < cols; c++) {
            const lx   = (c - (cols - 1) / 2) * xSpacing + xShift;
            const ly   = row * ySpacing;
            const edge = (c === 0 || c === cols - 1 || row === 0 || row === 3);
            const tier = edge ? 1 : 3;
            entries.push({ lx, ly, tier, gridX: c + row * 10, gridY: row });
          }
        }
        break;
      }

      // ── Eagle: wide spread wings, tier-3 head, tier-2 body column ──
      case 'eagle': {
        // Head
        entries.push({ lx: 0, ly: 0, tier: 3, gridX: 6, gridY: 0 });
        // Neck
        [-24, 0, 24].forEach((x, i) => entries.push({ lx: x, ly: 38, tier: 2, gridX: i + 5, gridY: 1 }));
        // Upper wings (wide sweep)
        [-176, -132, -88, -44].forEach((x, i) =>
          entries.push({ lx: x, ly: 72, tier: 1, gridX: i, gridY: 2 }));
        entries.push({ lx: 0, ly: 72, tier: 2, gridX: 6, gridY: 2 }); // body
        [44, 88, 132, 176].forEach((x, i) =>
          entries.push({ lx: x, ly: 72, tier: 1, gridX: i + 7, gridY: 2 }));
        // Lower wings (broader, angled down)
        [-198, -154, -110, -66].forEach((x, i) =>
          entries.push({ lx: x, ly: 112, tier: 1, gridX: i, gridY: 3 }));
        [-22, 0, 22].forEach((x, i) =>
          entries.push({ lx: x, ly: 112, tier: 2, gridX: i + 5, gridY: 3 }));
        [66, 110, 154, 198].forEach((x, i) =>
          entries.push({ lx: x, ly: 112, tier: 1, gridX: i + 8, gridY: 3 }));
        // Wing tips curving down
        entries.push({ lx: -220, ly: 154, tier: 1, gridX: 0, gridY: 4 });
        entries.push({ lx:  220, ly: 154, tier: 1, gridX: 12, gridY: 4 });
        // Tail
        [-22, 0, 22].forEach((x, i) =>
          entries.push({ lx: x, ly: 152, tier: 2, gridX: i + 5, gridY: 4 }));
        break;
      }

      // ── Cross: plus-sign, tier-3 core, tier-1 tips ──
      case 'cross': {
        // Horizontal bar
        for (let i = -4; i <= 4; i++) {
          const tier = i === 0 ? 3 : Math.abs(i) <= 2 ? 2 : 1;
          entries.push({ lx: i * 44, ly: 80, tier, gridX: i + 6, gridY: 2 });
        }
        // Vertical bar (skip centre already added)
        [0, 1, 3, 4].forEach(row => {
          const tier = (row === 0 || row === 4) ? 1 : 2;
          entries.push({ lx: 0, ly: row * 40, tier, gridX: 6, gridY: row });
        });
        break;
      }

      // ── Claw: three finger columns + palm base ──
      case 'claw': {
        const fingers = [-120, 0, 120];
        fingers.forEach((fx, fi) => {
          for (let r = 0; r < 4; r++) {
            const tier = r === 0 ? 3 : r < 3 ? 2 : 1;
            entries.push({ lx: fx, ly: r * 40, tier, gridX: fi * 4, gridY: r });
          }
        });
        // Palm connecting all three fingers
        for (let c = -2; c <= 2; c++) {
          entries.push({ lx: c * 46, ly: 176, tier: 2, gridX: c + 6, gridY: 5 });
        }
        break;
      }

      // ── Skull: dome, eye sockets (tier-3), jaw, teeth gaps ──
      case 'skull': {
        // Dome
        [-88, -44, 0, 44, 88].forEach((x, i) =>
          entries.push({ lx: x, ly: 0, tier: 1, gridX: i, gridY: 0 }));
        // Eyes + cheek
        entries.push({ lx: -80, ly: 44, tier: 2, gridX: 0, gridY: 1 });
        entries.push({ lx: -44, ly: 44, tier: 3, gridX: 1, gridY: 1 }); // left eye
        entries.push({ lx:   0, ly: 44, tier: 1, gridX: 2, gridY: 1 }); // nose bridge
        entries.push({ lx:  44, ly: 44, tier: 3, gridX: 3, gridY: 1 }); // right eye
        entries.push({ lx:  80, ly: 44, tier: 2, gridX: 4, gridY: 1 });
        // Jaw
        [-66, -33, 0, 33, 66].forEach((x, i) =>
          entries.push({ lx: x, ly: 88, tier: 2, gridX: i, gridY: 2 }));
        // Teeth (gap at centre)
        [-55, -22, 22, 55].forEach((x, i) =>
          entries.push({ lx: x, ly: 130, tier: 1, gridX: i, gridY: 3 }));
        break;
      }
    }
    return entries;
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────────

  private get formationThinned(): boolean {
    if (this.waveEnemyCount === 0) return false;
    return this.enemies.filter(e => e.active).length < this.waveEnemyCount * 0.3;
  }

  /** Explicitly advance to the next visual theme and display its name banner.
   *  Called on: main-boss kill, wave completion, and score milestone. */
  private advanceTheme() {
    this.currentThemeIdx++;
    this.bgRenderer.setThemeByIndex(this.currentThemeIdx);
    const name = this.bgRenderer.getThemeName(this.currentThemeIdx);
    this.themeAnnouncement = { text: `— ${name} —`, life: 150, maxLife: 150 };
  }

  /** Score-milestone check — advances theme every THEME_SCORE_INTERVAL points. */
  private checkAndUpdateTheme() {
    const milestone = Math.floor(this.score / THEME_SCORE_INTERVAL);
    if (milestone > this.scoreThemeLevel) {
      this.scoreThemeLevel = milestone;
      this.advanceTheme();
    }
  }

  private spawnReinforcement() {
    const hpScale = 1 + Math.floor(this.wave / 4);
    const roll = Math.random();

    // Cap dive speed so reinforcements don't phase through the screen at high waves
    const maxDiveVy = 8;

    if (this.wave >= 5 && roll < 0.22) {
      // Single fast elite diver — high-HP, fast, right at the player
      const e = this.enemyPool.acquire(9000, 3, this.tierHp(3, hpScale), 0, 0, 0, 0);
      e.isDiving = true;
      e.x = CANVAS_WIDTH / 2 + (Math.random() - 0.5) * 80;
      e.y = -40;
      e.vx = (this.player.x - e.x) * 0.02;
      e.vy = Math.min(maxDiveVy, 3 + this.wave * 0.05);
      this.enemies.push(e);
    } else if (roll < 0.5) {
      // Pincer: enemies converge from both edges
      const count = 2 + Math.floor(Math.random() * 2); // 2–3 per side
      for (let i = 0; i < count; i++) {
        const tier = this.wave > 4 ? 2 : 1;
        // Left side
        const eL = this.enemyPool.acquire(9000 + i * 2, tier, this.tierHp(tier, hpScale), i, 0, 0, 0);
        eL.isDiving = true;
        eL.x = (i + 1) * 35;
        eL.y = -30 - i * 12;
        eL.vx = 1.3 + Math.random() * 0.7;
        eL.vy = 2.2 + Math.random();
        this.enemies.push(eL);
        // Right side
        const eR = this.enemyPool.acquire(9000 + i * 2 + 1, tier, this.tierHp(tier, hpScale), i, 0, 0, 0);
        eR.isDiving = true;
        eR.x = CANVAS_WIDTH - (i + 1) * 35;
        eR.y = -30 - i * 12;
        eR.vx = -(1.3 + Math.random() * 0.7);
        eR.vy = 2.2 + Math.random();
        this.enemies.push(eR);
      }
    } else {
      // Original evenly-spaced group
      const count = 3 + Math.floor(Math.random() * 2); // 3–4
      for (let i = 0; i < count; i++) {
        const tier = this.wave > 4 ? 2 : 1;
        const e = this.enemyPool.acquire(9000 + i, tier, this.tierHp(tier, hpScale), i, 0, 0, 0);
        e.isDiving = true;
        e.x = ((i + 1) / (count + 1)) * CANVAS_WIDTH;
        e.y = -30 - i * 15;
        e.vx = (this.player.x - e.x) * 0.02;
        e.vy = 2.2 + Math.random() * 1.2;
        this.enemies.push(e);
      }
    }
    // After spawning reinforcements, sync the enemy count so the 40%-overlap
    // trigger uses an accurate baseline (prevents overlap from firing too early
    // at high wave counts where reinforcement timing can be off).
    this.waveEnemyCount = this.enemies.filter(e => e.active).length;
  }

  // ─── Player ──────────────────────────────────────────────────────────────────

  updatePlayer() {
    if (this.player.isDead) return;

    // Chill debuff (from boss frost breath) dulls steering responsiveness
    const chillFactor = this.player.chillTimer > 0 ? 0.45 : 1;

    const dx = this.player.targetX - this.player.x;
    this.player.vx = dx * PLAYER_SPEED * chillFactor;
    this.player.x += this.player.vx;
    this.player.tilt = Math.max(-1, Math.min(1, this.player.vx / 10));

    const dy = this.player.targetY - this.player.y;
    this.player.vy = dy * PLAYER_SPEED * chillFactor;
    this.player.y += this.player.vy;

    // Shield decay
    if (this.player.shieldTimer > 0) {
      this.player.shieldTimer--;
      this.player.shieldActive = this.player.shieldTimer > 0;
    } else {
      this.player.shieldActive = false;
    }

    // Passive regen: +2 HP every 4s of not being hit, capped at 100 HP
    this.player.noHitStreak++;
    if (this.player.noHitStreak % 240 === 0 && this.hp < 100) {
      this.hp = Math.min(100, this.hp + 2);
      this.onStateChange({ hp: this.hp });
    }

    if (this.player.laserTimer > 0) {
      this.player.laserTimer--;
      this.player.laserActive = this.player.laserTimer > 0;
    } else {
      this.player.laserActive = false;
    }

    if (this.player.missileTimer > 0) {
      this.player.missileTimer--;
      this.player.missileActive = this.player.missileTimer > 0;
      if (this.player.missileActive && this.time % 20 === 0) this.fireMissile();
    } else {
      this.player.missileActive = false;
    }

    // ── Special weapon timers (independent — stacking is intentional) ──────
    if (this.player.fireWeaponTimer > 0) {
      this.player.fireWeaponTimer--;
      this.player.fireWeaponActive = this.player.fireWeaponTimer > 0;
      if (!this.player.fireWeaponActive) this.onStateChange({ fireActive: false });
    } else {
      this.player.fireWeaponActive = false;
    }

    if (this.player.lightningTimer > 0) {
      this.player.lightningTimer--;
      this.player.lightningActive = this.player.lightningTimer > 0;
      if (!this.player.lightningActive) this.onStateChange({ lightningActive: false });
    } else {
      this.player.lightningActive = false;
    }

    if (this.player.pulsarTimer > 0) {
      this.player.pulsarTimer--;
      this.player.pulsarActive = this.player.pulsarTimer > 0;
      if (!this.player.pulsarActive) this.onStateChange({ pulsarActive: false });
    } else {
      this.player.pulsarActive = false;
    }

    if (this.player.teslaTimer > 0) {
      this.player.teslaTimer--;
      this.player.teslaActive = this.player.teslaTimer > 0;
      if (!this.player.teslaActive) this.onStateChange({ teslaActive: false });
    } else {
      this.player.teslaActive = false;
    }

    if (this.player.bombTimer > 0) {
      this.player.bombTimer--;
      this.player.bombActive = this.player.bombTimer > 0;
      if (!this.player.bombActive) this.onStateChange({ bombActive: false });
    } else {
      this.player.bombActive = false;
    }

    if (this.player.nukeTimer > 0) {
      this.player.nukeTimer--;
      this.player.nukeActive = this.player.nukeTimer > 0;
      if (!this.player.nukeActive) this.onStateChange({ nukeActive: false });
    } else {
      this.player.nukeActive = false;
    }

    if (this.player.scatterTimer > 0) {
      this.player.scatterTimer--;
      this.player.scatterActive = this.player.scatterTimer > 0;
      if (!this.player.scatterActive) this.onStateChange({ scatterActive: false });
    } else {
      this.player.scatterActive = false;
    }

    if (this.player.vortexTimer > 0) {
      this.player.vortexTimer--;
      this.player.vortexActive = this.player.vortexTimer > 0;
      if (!this.player.vortexActive) this.onStateChange({ vortexActive: false });
    } else {
      this.player.vortexActive = false;
    }

    if (this.player.frostTimer > 0) {
      this.player.frostTimer--;
      this.player.frostActive = this.player.frostTimer > 0;
      if (!this.player.frostActive) this.onStateChange({ frostActive: false });
    } else {
      this.player.frostActive = false;
    }

    // Chill debuff from boss frost breath — slows target lerp, not movement input
    if (this.player.chillTimer > 0) this.player.chillTimer--;

    // Per-weapon cooldowns — bomb/nuke fire slowly regardless of overall fire rate
    if (this.player.bombCooldown > 0) this.player.bombCooldown--;
    if (this.player.nukeCooldown > 0) this.player.nukeCooldown--;

    this.player.fireTimer--;
    if (this.player.fireTimer <= 0) {
      // Touch-to-fire: only shoot while the player's finger is on the screen
      if (this.isTouching) this.firePlayerWeapon();
      // Fire rate = fastest active special; fall back to plasma rate
      let fireRate = Math.max(2, 6 - this.weaponLevel);
      if (this.player.fireWeaponActive)  fireRate = Math.min(fireRate, 3);
      if (this.player.teslaActive)       fireRate = Math.min(fireRate, 5);
      if (this.player.scatterActive)     fireRate = Math.max(fireRate, 8); // scatter fires slower than plasma
      if (this.player.vortexActive)      fireRate = Math.min(fireRate, 7);
      if (this.player.lightningActive)   fireRate = Math.min(fireRate, 8);
      if (this.player.pulsarActive)      fireRate = Math.min(fireRate, 22);
      if (this.player.bombActive)        fireRate = Math.min(fireRate, 28);
      if (this.player.nukeActive)        fireRate = Math.min(fireRate, 42);
      this.player.fireTimer = fireRate;
    }
  }

  /** Per-bullet damage scalar tied to weapon level — leveling up now hits harder, not just wider. */
  private get bulletDamage(): number {
    return 1 + (this.weaponLevel - 1) * 0.4;
  }

  firePlayerWeapon() {
    // Cap total active player bullets to prevent runaway accumulation during heavy specials
    const playerBulletCount = this.bullets.filter(b => !b.isEnemy && b.active).length;
    if (playerBulletCount >= 120) return;

    AudioManager.play('shoot');

    const px = this.player.x;
    const py = this.player.y - 20;
    const speed = -BULLET_SPEED;
    const dmg = this.bulletDamage;

    // ── Build active-specials list for per-ray cycling ────────────────────
    type SpecialType = 'fire' | 'lightning' | 'pulsar' | 'tesla' | 'bomb' | 'nuke' | 'scatter' | 'vortex' | 'frost';
    const activeSpecials: SpecialType[] = [];
    if (this.player.fireWeaponActive) activeSpecials.push('fire');
    if (this.player.lightningActive)  activeSpecials.push('lightning');
    if (this.player.pulsarActive)     activeSpecials.push('pulsar');
    if (this.player.teslaActive)      activeSpecials.push('tesla');
    if (this.player.bombActive)       activeSpecials.push('bomb');
    if (this.player.nukeActive)       activeSpecials.push('nuke');
    if (this.player.scatterActive)    activeSpecials.push('scatter');
    if (this.player.vortexActive)     activeSpecials.push('vortex');
    if (this.player.frostActive)      activeSpecials.push('frost');

    // Each ray in the volley gets the next special in the rotation.
    // Scatter replaces its slot with a 9-pellet cone burst.
    const scatterBursts: Array<{ x: number; y: number }> = [];

    const assignRay = (b: ReturnType<typeof this.bulletPool.acquire>, ri: number): SpecialType | null => {
      if (activeSpecials.length === 0) return null;
      const type = activeSpecials[ri % activeSpecials.length];
      b.weaponType = type;
      switch (type) {
        case 'fire':      b.damage *= 1.5; break;
        case 'lightning': b.damage *= 2.5; b.width = 6;  b.height = 22; break;
        case 'pulsar':    b.damage *= 5;   b.width = 8;  b.height = 8;  break;
        case 'tesla':     b.damage *= 3;   b.width = 8;  b.height = 28; break;
        case 'bomb':
          if (this.player.bombCooldown > 0) { b.weaponType = 'plasma'; break; }
          this.player.bombCooldown = 48;
          b.damage *= 8; b.width = 18; b.height = 18; b.vy *= 0.38;
          break;
        case 'nuke':
          if (this.player.nukeCooldown > 0) { b.weaponType = 'plasma'; break; }
          this.player.nukeCooldown = 80;
          b.damage *= 25; b.width = 28; b.height = 36; b.vy *= 0.22; b.vx = 0;
          break;
        case 'vortex':    b.damage *= 2;   b.width = 10; b.height = 10;
          if (b.vx === 0) b.vx = (ri % 2 === 0 ? 0.6 : -0.6); break;
        case 'frost':     b.damage *= 0.9; b.width = 7;  b.height = 18; break;
        case 'scatter':
          scatterBursts.push({ x: b.x, y: b.y });
          b.active = false; // placeholder bullet cancelled; cone spawned below
          break;
      }
      return type;
    };

    // ── Weapon volley — spread driven by upgrade level ────────────────────
    let ri = this.player.weaponCycleIndex;
    const spawnB = (ox: number, vx: number, vy: number) => {
      const b = this.bulletPool.acquire(px + ox, py, vx, vy, false, dmg);
      assignRay(b, ri++);
      if (b.active) this.bullets.push(b);
      else this.bulletPool.release(b);
    };
    switch (this.weaponLevel) {
      case 1: spawnB(0, 0, speed); break;
      case 2: spawnB(-8, 0, speed); spawnB(8, 0, speed); break;
      case 3: spawnB(0, 0, speed); spawnB(-12, 0, speed); spawnB(12, 0, speed); break;
      case 4:
        spawnB(-10, 0, speed); spawnB(10, 0, speed);
        spawnB(-15, -2, speed * 0.9); spawnB(15, 2, speed * 0.9);
        break;
      default:
        spawnB(0, 0, speed);
        spawnB(-12, -1, speed); spawnB(12, 1, speed);
        spawnB(-24, -2.5, speed * 0.9); spawnB(24, 2.5, speed * 0.9);
        break;
    }

    // Scatter bursts — 5 pellets in a wide cone replacing the slot
    for (const sp of scatterBursts) {
      for (let i = -2; i <= 2; i++) {
        const b = this.bulletPool.acquire(sp.x + i * 7, sp.y, i * 3.2, speed * 1.2, false, dmg * 0.75);
        b.weaponType = 'scatter';
        b.width = 4; b.height = 4;
        this.bullets.push(b);
      }
    }

    if (activeSpecials.length > 0) this.player.weaponCycleIndex = ri % activeSpecials.length;
    else this.player.weaponCycleIndex = 0;
  }

  fireMissile() {
    this.missiles.push(this.missilePool.acquire(this.player.x, this.player.y));
  }

  // ─── Bullets / missiles ──────────────────────────────────────────────────────

  updateBullets() {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];

      // Homing bullets (boss phase-3 volley) steer toward player
      if (b.isHoming && b.isEnemy && !this.player.isDead) {
        const dx = this.player.x - b.x;
        const dy = this.player.y - b.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 0) {
          b.vx += (dx / dist) * 0.35;
          b.vy += (dy / dist) * 0.35;
        }
        const spd = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        if (spd > 7) { b.vx = (b.vx / spd) * 7; b.vy = (b.vy / spd) * 7; }
      }

      // Age the bullet — drives animations and size growth
      b.age++;
      if (!b.isEnemy) {
        if (b.weaponType === 'pulsar') {
          b.width  = Math.min(72, 8 + b.age * 0.9);
          b.height = b.width;
        }
        // Vortex orbs spiral outward each frame
        if (b.weaponType === 'vortex') {
          b.vx += Math.sign(b.vx || 1) * 0.2;
        }
      }

      b.x += b.vx;
      b.y += b.vy;
      // Player bullets have a travel-distance cap of 60% of screen height.
      // They die after moving CANVAS_HEIGHT * 0.6 upward from their spawn point,
      // regardless of where the ship is — forcing players to close distance.
      // Laser (player beam) is a separate draw system and is never in this pool.
      const offScreen = b.y < -50 || b.y > CANVAS_HEIGHT + 50 || b.x < -50 || b.x > CANVAS_WIDTH + 50;
      const bulletRangeExceeded = !b.isEnemy && (b.spawnY - b.y) > CANVAS_HEIGHT * 0.6;
      if (offScreen || bulletRangeExceeded) {
        b.active = false;
        this.bulletPool.release(b);
        this.bullets.splice(i, 1);
      }
    }
  }

  updateMissiles() {
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.life--;

      let target: Enemy | Boss | null = null;
      if (this.boss.active) {
        target = this.boss;
      } else {
        target = this.enemies.find(e => e.active) || null;
      }

      if (target) {
        const dx = target.x - m.x;
        const dy = target.y - m.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 0) { m.vx += (dx / dist) * 0.5; m.vy += (dy / dist) * 0.5; }
      }

      const speed = Math.sqrt(m.vx * m.vx + m.vy * m.vy);
      if (speed > 8) { m.vx = (m.vx / speed) * 8; m.vy = (m.vy / speed) * 8; }

      m.x += m.vx;
      m.y += m.vy;

      if (m.life <= 0 || !m.active) {
        m.active = false;
        this.missilePool.release(m);
        this.missiles.splice(i, 1);
      }
    }
  }

  // ─── Formation & enemies ─────────────────────────────────────────────────────

  updateFormation() {
    if (!this.formation.active) return;
    this.formation.time++;

    const targetX = CANVAS_WIDTH / 2 - this.formation.width / 2;

    if (this.formation.entryPhase === 0) {
      // ── Entry patterns ────────────────────────────────────────────────────
      switch (this.formation.entryPattern) {
        case 'drop': {
          if (this.formation.y < 50) { this.formation.y += 2.8; }
          else { this.formation.entryPhase = 1; }
          break;
        }
        case 'side-sweep': {
          const fromLeft = this.formation.entryStartX < 0;
          if (this.formation.y < 40) this.formation.y += 1.4;
          const dx = targetX - this.formation.x;
          if (Math.abs(dx) > 3) {
            this.formation.x += fromLeft ? 4 : -4;
          } else if (this.formation.y >= 40) {
            this.formation.entryPhase = 1;
          } else {
            this.formation.y += 1.2;
          }
          break;
        }
        case 'split': {
          const speed = Math.max(1.5, 4 - this.formation.time * 0.04);
          if (this.formation.y < 50) { this.formation.y += speed; }
          else { this.formation.entryPhase = 1; }
          break;
        }
        case 'spiral': {
          const amplitude = Math.max(0, 100 - this.formation.time * 1.8);
          this.formation.x = targetX + Math.sin(this.formation.time * 0.14) * amplitude;
          if (this.formation.y < 50) { this.formation.y += 2; }
          else { this.formation.entryPhase = 1; }
          break;
        }

        // ── NEW dramatic patterns ─────────────────────────────────────────
        case 'blitz': {
          // Screams in at top speed, slams to position with a screen shake
          const blitzSpeed = Math.max(2, 9 - this.formation.time * 0.12);
          if (this.formation.y < 50) {
            this.formation.y += blitzSpeed;
          } else {
            this.shakeIntensity = 10;
            this.screenFlash   = 0.2;
            this.formation.entryPhase = 1;
          }
          break;
        }
        case 'converge': {
          // Formation anchor descends gently; enemies fly from scatter to slots via entryOffset lerp
          if (this.formation.y < 55) { this.formation.y += 2.4; }
          else { this.formation.entryPhase = 1; }
          break;
        }
        case 'pincer': {
          // Anchor descends; left/right halves sweep in from opposite sides via entryOffset lerp
          if (this.formation.y < 50) { this.formation.y += 2.2; }
          else { this.formation.entryPhase = 1; }
          break;
        }
        case 'cascade': {
          // Anchor drops fast; rows stagger-in via their differing initial entryOffsetY values
          if (this.formation.y < 50) { this.formation.y += 3.5; }
          else { this.formation.entryPhase = 1; }
          break;
        }

        // ── Side-entry patterns ───────────────────────────────────────────
        // Formation is already at its settled Y; enemies fly in from off-screen
        // sides via entryOffsetX lerp. Phase ends when all offsets reach zero.
        case 'side-left':
        case 'side-right':
        case 'side-both': {
          const anyInFlight = this.enemies.some(
            e => e.active && (Math.abs(e.entryOffsetX) > 1 || Math.abs(e.entryOffsetY) > 1)
          );
          if (!anyInFlight) this.formation.entryPhase = 1;
          break;
        }
      }
    } else {
      // ── Settled drift — gentle side-to-side with slow creep downward ──────
      const pulse = Math.sin(this.formation.time * 0.012) * 5;
      this.formation.x = targetX + Math.sin(this.formation.time * 0.022) * 55;
      this.formation.y += 0.12 + (pulse > 0 ? 0.06 : 0);
    }

    // Fire rate — fast baseline, thinned survivors get even more desperate
    const thinned = this.formationThinned;
    const baseInterval = Math.max(12, 50 - this.wave * 4);
    const interval = thinned ? Math.max(8, Math.floor(baseInterval * 0.55)) : baseInterval;

    this.formation.fireTimer--;
    if (this.formation.fireTimer <= 0 && this.formation.y > 0) {
      this.formation.fireTimer = interval;
      const shooters = this.enemies.filter(e => e.active && !e.isDiving && e.diveWarningTimer === 0);
      if (shooters.length > 0) {
        // Scale simultaneous shooters: min 2, up to 15 at high waves/density
        const activeCount = shooters.length;
        const maxShooters = Math.min(15, Math.max(2,
          2 + Math.floor(this.wave / 2) + Math.floor(activeCount / 8)
        ));
        const count = Math.min(maxShooters, shooters.length);
        // Pick count distinct shooters without replacement
        const pool = [...shooters];
        for (let i = 0; i < count; i++) {
          const idx = Math.floor(Math.random() * pool.length);
          const shooter = pool.splice(idx, 1)[0];
          // Tier-2+ enemies occasionally fire a chilling frost bolt instead of
          // their normal shot — chance ramps up with wave for later pressure.
          const frostChance = this.wave >= 3 ? Math.min(0.28, 0.06 + this.wave * 0.02) : 0;
          if (shooter.tier >= 2 && !shooter.isMiniboss && Math.random() < frostChance) {
            this.fireEnemyFrostBullet(shooter);
          } else {
            this.fireEnemyBullet(shooter);
          }
        }
      }
    }
  }

  /** Tier-based attack: tier-1 straight, tier-2 aimed, tier-3 3-round burst.
   *  At higher waves: tier-1 gets a spread upgrade, tier-2/3 get wider spreads,
   *  miniboss fires a 5-bullet radial fan. */
  private fireEnemyBullet(e: Enemy) {
    const speed = ENEMY_BULLET_SPEED + this.wave * 0.25;

    if (e.isMiniboss) {
      // Miniboss: 5-bullet spread fan aimed at player
      const dx = this.player.x - e.x;
      const dy = (this.player.y - e.y) || 200;
      const baseAngle = Math.atan2(dy, dx);
      for (let i = -2; i <= 2; i++) {
        const a = baseAngle + i * 0.22;
        this.bullets.push(this.bulletPool.acquire(e.x, e.y, Math.cos(a) * speed, Math.sin(a) * speed, true, 12));
      }
      return;
    }

    if (e.tier === 1) {
      if (this.wave >= 6) {
        // Spread upgrade: 3-bullet fan at wave 6+
        this.bullets.push(this.bulletPool.acquire(e.x, e.y, -1.2, speed, true, 10));
        this.bullets.push(this.bulletPool.acquire(e.x, e.y, 0,    speed, true, 10));
        this.bullets.push(this.bulletPool.acquire(e.x, e.y, 1.2,  speed, true, 10));
      } else {
        // Straight down
        this.bullets.push(this.bulletPool.acquire(e.x, e.y, 0, speed, true, 10));
      }
    } else if (e.tier === 2) {
      // Aimed toward player, plus spread wings at wave 4+
      const dx = this.player.x - e.x;
      const dy = Math.abs(this.player.y - e.y) || 200;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const vx = (dx / dist) * speed, vy = (dy / dist) * speed;
      this.bullets.push(this.bulletPool.acquire(e.x, e.y, vx, vy, true, 10));
      if (this.wave >= 4) {
        // Two flanking bullets angled ±15°
        const angle = Math.atan2(vy, vx);
        const spread = 0.26;
        this.bullets.push(this.bulletPool.acquire(e.x, e.y, Math.cos(angle - spread) * speed, Math.sin(angle - spread) * speed, true, 10));
        this.bullets.push(this.bulletPool.acquire(e.x, e.y, Math.cos(angle + spread) * speed, Math.sin(angle + spread) * speed, true, 10));
      }
    } else {
      // Tier-3: 3-round burst frame-counted (pauses correctly with game loop)
      this.bullets.push(this.bulletPool.acquire(e.x, e.y, 0, speed, true, 10));
      e.burstCount = this.wave >= 8 ? 4 : 2; // more shots at higher waves
      e.burstTimer = 9;
    }
  }

  /** Chilling frost bolt fired by regular tier-2+ enemies — aimed at the
   *  player, slower than a normal shot, and applies the same chill debuff
   *  as the boss's frost breath on hit (handled in checkCollisions). */
  private fireEnemyFrostBullet(e: Enemy) {
    const speed = (ENEMY_BULLET_SPEED + this.wave * 0.2) * 0.75;
    const dx = this.player.x - e.x;
    const dy = (this.player.y - e.y) || 200;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    const vx = (dx / dist) * speed, vy = (dy / dist) * speed;
    const b = this.bulletPool.acquire(e.x, e.y, vx, vy, true, 8);
    b.weaponType = 'frost';
    b.width = 8; b.height = 8;
    this.bullets.push(b);
  }

  updateEnemies() {
    const thinned = this.formationThinned;

    for (const e of this.enemies) {
      if (!e.active) continue;

      // ── Frost freeze — enemy is locked in place, skips diving/attacking.
      // Still tracks formation position so it doesn't visually detach.
      if (e.frozenTimer > 0) {
        e.frozenTimer--;
        e.x = this.formation.x + e.localX + e.width / 2 + e.entryOffsetX;
        e.y = this.formation.y + e.localY + e.height / 2 + e.entryOffsetY;
        continue;
      }

      if (e.shieldFlashTimer > 0) e.shieldFlashTimer--;

      // ── Tier-3 burst fire — frame-counted, ticks (and pauses) with the rest
      // of the loop instead of an independent wall-clock setTimeout.
      if (e.burstCount > 0) {
        e.burstTimer--;
        if (e.burstTimer <= 0) {
          const speed = ENEMY_BULLET_SPEED + this.wave * 0.2;
          this.bullets.push(this.bulletPool.acquire(e.x, e.y, 0, speed, true, 10));
          e.burstCount--;
          e.burstTimer = 11;
        }
      }

      // ── Warning / telegraph phase ─────────────────────────────────────────
      if (e.diveWarningTimer > 0) {
        // Enemy still follows the formation during the warning
        e.x = this.formation.x + e.localX + e.width / 2 + e.entryOffsetX;
        e.y = this.formation.y + e.localY + e.height / 2 + e.entryOffsetY;

        e.diveWarningTimer--;
        // Rapid flicker as visual telegraph
        e.flashTimer = (e.diveWarningTimer % 6 < 3) ? 1 : 0;

        if (e.diveWarningTimer === 0) {
          // Activate dive — initial velocity curves toward player
          e.isDiving = true;
          const dx = this.player.x - e.x;
          e.vx = dx * 0.018;
          e.vy = 1.8 + Math.random() * 1.2 + this.wave * 0.04;
        }
        continue;
      }

      // ── Formation movement ────────────────────────────────────────────────
      if (!e.isDiving) {
        // Lerp entry offsets toward 0 so enemies fly to their slot mid-air
        if (this.formation.entryPhase === 0) {
          e.entryOffsetX *= 0.82;
          e.entryOffsetY *= 0.82;
          if (Math.abs(e.entryOffsetX) < 0.5) e.entryOffsetX = 0;
          if (Math.abs(e.entryOffsetY) < 0.5) e.entryOffsetY = 0;
        } else {
          e.entryOffsetX = 0;
          e.entryOffsetY = 0;
        }
        e.x = this.formation.x + e.localX + e.width / 2 + e.entryOffsetX;
        e.y = this.formation.y + e.localY + e.height / 2 + e.entryOffsetY;
        if (e.flashTimer > 0) e.flashTimer--;

        // Dive probability: near-zero in waves 1-2 (player dominates), ramps from wave 3.
        // Thinned bonus also scales with wave so early thinning isn't punishing.
        const currentDivers = this.enemies.filter(n => n.active && (n.isDiving || n.diveWarningTimer > 0)).length;
        const maxConcurrentDivers = Math.min(10, 1 + Math.floor(this.wave / 2));
        const thinnedBonus = thinned ? Math.min(0.006, 0.0018 * this.wave) : 0;
        // Capped at 0.04 so at ultra-high wave numbers enemies don't all dive
        // simultaneously and leave the formation permanently empty.
        const diveProb = Math.min(0.04, (this.wave <= 2
          ? 0.0002 * this.wave          // wave 1: ~1 dive/8s with 40 enemies; wave 2: 2×
          : 0.0006 + (this.wave - 2) * 0.0014  // ramps up from wave 3
        ) + thinnedBonus);

        if (this.formation.y > 40 && this.formation.entryPhase === 1 && currentDivers < maxConcurrentDivers && Math.random() < diveProb) {
          // Telegraph the dive
          e.diveWarningTimer = 25;
          this.warnMarkers.push({ x: e.x, y: e.y - e.height / 2 - 12, life: 25, maxLife: 25, type: 'dive' });

          // Coordinated dive: 20 % chance to pull ≤2 row-mates (only if under diver cap)
          if (Math.random() < 0.2 && currentDivers + 1 < maxConcurrentDivers) {
            const rowMates = this.enemies.filter(n =>
              n.active && n !== e && n.gridY === e.gridY && !n.isDiving && n.diveWarningTimer === 0
            );
            const pullCount = Math.min(2, rowMates.length);
            for (let k = 0; k < pullCount && Math.random() < 0.6; k++) {
              rowMates[k].diveWarningTimer = 25;
              this.warnMarkers.push({
                x: rowMates[k].x, y: rowMates[k].y - rowMates[k].height / 2 - 12,
                life: 25, maxLife: 25, type: 'dive',
              });
            }
          }
        }
      } else {
        // ── Curved dive ───────────────────────────────────────────────────
        if (e.flashTimer > 0) e.flashTimer--;
        e.vx *= 0.93;  // gradually straighten toward vertical
        e.x += e.vx;
        e.y += e.vy;

        if (e.y > CANVAS_HEIGHT + 50) {
          // Enemy slipped past the player — penalise one life
          if (!this.player.shieldActive) this.damagePlayer(100);
          e.isDiving = false;
          e.diveWarningTimer = 0;
          e.vx = 0;
          // Re-snap to current formation position
          e.x = this.formation.x + e.localX + e.width / 2;
          e.y = -50;
        }
      }
    }
  }

  // ─── Boss ────────────────────────────────────────────────────────────────────

  updateBoss() {
    if (!this.boss.active) return;
    this.boss.time++;

    if (this.boss.y < 150) {
      this.boss.y += 1.5;
    } else {
      this.boss.x = CANVAS_WIDTH / 2 + Math.sin(this.boss.time * 0.03) * 100;
    }

    // Phase gate
    const hpPct = this.boss.hp / this.boss.maxHp;
    if (hpPct < 0.3) this.boss.phase = 3;
    else if (hpPct < 0.6) this.boss.phase = 2;
    else this.boss.phase = 1;

    if (this.boss.flashTimer > 0) this.boss.flashTimer--;

    const anySpecialActive =
      this.boss.heavyAttackWindup > 0 ||
      this.boss.frostBreathWindup > 0 ||
      this.boss.frostBreathActive > 0 ||
      this.boss.laserWindup > 0 ||
      this.boss.laserActive ||
      this.boss.missileVolleyWindup > 0;

    // ── Regular spread fire (blocked during special attacks) ──────────────
    this.boss.fireTimer--;
    if (this.boss.fireTimer <= 0 && this.boss.y >= 100 && !anySpecialActive) {
      // Tighter fire intervals for relentless boss pressure
      this.boss.fireTimer = this.boss.phase === 1 ? 35 : this.boss.phase === 2 ? 22 : 14;
      const fireSpread = (count: number, spd: number) => {
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI / count) * i + Math.PI / (count * 2);
          this.bullets.push(this.bulletPool.acquire(
            this.boss.x, this.boss.y + 40,
            Math.cos(angle) * spd, Math.sin(angle) * spd,
            true, 10
          ));
        }
      };
      if (this.boss.phase === 1) fireSpread(5, 4);
      if (this.boss.phase === 2) fireSpread(7, 5);
      if (this.boss.phase === 3) {
        fireSpread(9, 6);
        if (this.boss.wingsActive) {
          this.bullets.push(this.bulletPool.acquire(this.boss.x - 30, this.boss.y + 20, 0, 7, true, 10));
          this.bullets.push(this.bulletPool.acquire(this.boss.x + 30, this.boss.y + 20, 0, 7, true, 10));
        }
      }
    }

    // ── Phase 1+: Heavy aimed volley ──────────────────────────────────────
    if (this.boss.heavyAttackWindup > 0) {
      this.boss.heavyAttackWindup--;
      if (this.boss.heavyAttackWindup % 4 < 2) this.boss.flashTimer = 2;

      if (this.boss.heavyAttackWindup === 0 && this.boss.y >= 100) {
        const bx = this.boss.x, by = this.boss.y + 40;
        const dx = this.player.x - bx, dy = this.player.y - by;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const spd = 9;
        for (let i = -2; i <= 2; i++) {
          const angle = Math.atan2(dy, dx) + i * 0.14;
          this.bullets.push(this.bulletPool.acquire(bx, by, Math.cos(angle) * spd, Math.sin(angle) * spd, true, 15));
        }
        this.shakeIntensity = 8;
        this.screenFlash = 0.35;
        // Tighter cooldowns — boss heavy attacks feel relentless, not slow
        this.boss.heavyFireTimer = this.boss.phase === 1 ? 180 : this.boss.phase === 2 ? 130 : 90;
      }
    } else if (this.boss.heavyFireTimer > 0) {
      this.boss.heavyFireTimer--;
    } else if (this.boss.y >= 100 && !anySpecialActive) {
      this.boss.heavyAttackWindup = 30;
      this.warnMarkers.push({ x: this.boss.x, y: this.boss.y - 65, life: 30, maxLife: 30, type: 'boss' });
    }

    // ── Phase 2+: Sweeping laser beam ─────────────────────────────────────
    if (this.boss.phase >= 2 && this.boss.y >= 100) {
      if (this.boss.laserWindup > 0) {
        // Telegraph: cyan glow windup
        this.boss.laserWindup--;
        if (this.boss.laserWindup === 0) {
          // Laser starts sweeping from one side to the other
          this.boss.laserActive = true;
          this.boss.laserAngle = Math.random() < 0.5 ? Math.PI * 0.55 : Math.PI * 0.45;
          this.boss.laserSweepTimer = 80 + this.boss.phase * 10;
        }
      } else if (this.boss.laserActive) {
        // Sweep the laser angle
        const sweepDir = this.boss.laserAngle < Math.PI * 0.5 ? 1 : -1;
        this.boss.laserAngle += sweepDir * 0.022;
        this.boss.laserSweepTimer--;

        // Laser damage to player every 4 frames (done in checkCollisions)
        if (this.boss.laserSweepTimer <= 0) {
          this.boss.laserActive = false;
          this.boss.laserCooldown = this.boss.phase === 2 ? 260 : 180;
          this.screenFlash = 0.15;
        }
      } else if (this.boss.laserCooldown > 0) {
        this.boss.laserCooldown--;
      } else if (!anySpecialActive) {
        // Start windup
        this.boss.laserWindup = 35;
        this.warnMarkers.push({ x: this.boss.x, y: this.boss.y - 65, life: 35, maxLife: 35, type: 'boss' });
      }
    }

    // ── Phase 3: Homing missile volley ────────────────────────────────────
    if (this.boss.phase === 3 && this.boss.y >= 100) {
      if (this.boss.missileVolleyWindup > 0) {
        this.boss.missileVolleyWindup--;
        if (this.boss.missileVolleyWindup === 0) {
          // Fire 5 homing enemy bullets in a spread
          const bx = this.boss.x, by = this.boss.y + 40;
          const dx = this.player.x - bx, dy = this.player.y - by;
          const baseAngle = Math.atan2(dy, dx);
          for (let i = -2; i <= 2; i++) {
            const a = baseAngle + i * 0.2;
            const spd = 3.5;
            const b = this.bulletPool.acquire(bx, by, Math.cos(a) * spd, Math.sin(a) * spd, true, 12);
            b.isHoming = true;
            this.bullets.push(b);
          }
          this.shakeIntensity = 7;
          this.boss.missileVolleyCooldown = 200;
        }
      } else if (this.boss.missileVolleyCooldown > 0) {
        this.boss.missileVolleyCooldown--;
      } else if (!anySpecialActive) {
        this.boss.missileVolleyWindup = 28;
        this.warnMarkers.push({ x: this.boss.x, y: this.boss.y - 65, life: 28, maxLife: 28, type: 'boss' });
      }
    }

    // ── Phase 2+: Frost breath — a spreading icy cone that chills the player
    // on hit (slows movement response, doesn't freeze outright). Gives the
    // boss a distinct weapon beyond the laser/missile pattern so longer
    // fights feel varied rather than repetitive.
    if (this.boss.phase >= 2 && this.boss.y >= 100) {
      if (this.boss.frostBreathWindup > 0) {
        this.boss.frostBreathWindup--;
        if (this.boss.frostBreathWindup % 4 < 2) this.boss.flashTimer = 2;
        if (this.boss.frostBreathWindup === 0) {
          this.boss.frostBreathActive = 26;
        }
      } else if (this.boss.frostBreathActive > 0) {
        this.boss.frostBreathActive--;
        // Fire an icy bolt every few frames while the cone is active
        if (this.boss.frostBreathActive % 5 === 0) {
          const bx = this.boss.x, by = this.boss.y + 40;
          const dx = this.player.x - bx, dy = this.player.y - by;
          const baseAngle = Math.atan2(dy, dx);
          for (let i = -1; i <= 1; i++) {
            const a = baseAngle + i * 0.22;
            const spd = 4.5;
            const b = this.bulletPool.acquire(bx, by, Math.cos(a) * spd, Math.sin(a) * spd, true, 8);
            b.weaponType = 'frost';
            b.width = 8; b.height = 8;
            this.bullets.push(b);
          }
        }
        if (this.boss.frostBreathActive === 0) {
          this.boss.frostBreathCooldown = this.boss.phase === 2 ? 320 : 240;
        }
      } else if (this.boss.frostBreathCooldown > 0) {
        this.boss.frostBreathCooldown--;
      } else if (!anySpecialActive) {
        this.boss.frostBreathWindup = 32;
        this.warnMarkers.push({ x: this.boss.x, y: this.boss.y - 65, life: 32, maxLife: 32, type: 'boss' });
      }
    }
  }

  // ─── Power-ups & effects ─────────────────────────────────────────────────────

  updatePowerUps() {
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const p = this.powerUps[i];
      p.y += p.vy;
      p.time++;
      if (p.y > CANVAS_HEIGHT + 50) {
        p.active = false;
        this.powerUpPool.release(p);
        this.powerUps.splice(i, 1);
      }
    }

    // Rare screen-nuke: floats down the left edge on its own independent timer.
    if (!this.player.isDead) {
      this.screenNukeTimer--;
      if (this.screenNukeTimer <= 0) {
        this.screenNukeTimer = 1400 + Math.floor(Math.random() * 600); // ~23-33s between spawns
        this.powerUps.push(this.powerUpPool.acquire(50, -30, 'screen_nuke'));
      }
    }
  }

  updateEffects() {
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const e = this.explosions[i];
      e.life--;
      if (e.life <= 0) { e.active = false; this.explosionPool.release(e); this.explosions.splice(i, 1); }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx; p.y += p.vy; p.life--;
      if (p.life <= 0) { p.active = false; this.particlePool.release(p); this.particles.splice(i, 1); }
    }
    // Age expanding blast rings
    for (let i = this.blastRings.length - 1; i >= 0; i--) {
      this.blastRings[i].life--;
      if (this.blastRings[i].life <= 0) this.blastRings.splice(i, 1);
    }
  }

  spawnExplosion(x: number, y: number, type: 'small' | 'large' | 'boss' | 'supernova' | 'blackhole') {
    this.explosions.push(this.explosionPool.acquire(x, y, type));
  }

  dropPowerUp(x: number, y: number, tier: number = 1) {
    // Higher drop rates to keep up with the increased enemy intensity
    const chance = tier === 3 ? 0.55 : tier === 2 ? 0.35 : 0.18;
    this.killsSincePowerUp++;
    // Pity counter: guarantees drop at 8 kills instead of 12 for steadier flow
    const pityForced = this.killsSincePowerUp >= 8;
    if (!pityForced && Math.random() > chance) return;
    this.killsSincePowerUp = 0;

    // Explicit probability table — no array duplication, easy to tune
    type WeightedDrop = { type: PowerUpType; w1: number; w2: number; w3: number };
    const table: WeightedDrop[] = [
      { type: 'weapon_up',   w1: 22, w2: 18, w3: 12 },
      { type: 'missiles',    w1: 16, w2: 14, w3: 10 },
      { type: 'laser',       w1: 16, w2: 14, w3: 10 },
      { type: 'fire',        w1:  0, w2: 10, w3:  8 }, // tier-2+
      { type: 'lightning',   w1:  0, w2:  9, w3:  8 }, // tier-2+
      { type: 'pulsar',      w1:  0, w2:  0, w3:  7 }, // tier-3 only
      { type: 'tesla',       w1:  0, w2:  9, w3:  8 }, // tier-2+
      { type: 'bomb',        w1:  0, w2:  7, w3:  8 }, // tier-2+
      { type: 'nuke',        w1:  0, w2:  0, w3:  4 }, // tier-3 only (rare)
      { type: 'scatter',     w1:  0, w2:  9, w3:  7 }, // tier-2+
      { type: 'vortex',      w1:  0, w2:  7, w3:  7 }, // tier-2+
      { type: 'frost',       w1:  0, w2:  8, w3:  8 }, // tier-2+
      { type: 'health_pack', w1:  0, w2: 12, w3: 14 }, // tier-1 can't drop health
      { type: 'shield',      w1:  0, w2:  0, w3:  8 }, // only tier-3
      { type: 'score_bonus', w1:  0, w2:  0, w3:  6 }, // only tier-3
    ];

    const weights = table.map(r => tier === 1 ? r.w1 : tier === 2 ? r.w2 : r.w3);
    const total = weights.reduce((s, w) => s + w, 0);
    let roll = Math.random() * total;
    let chosen: PowerUpType = 'weapon_up';
    for (let i = 0; i < table.length; i++) {
      roll -= weights[i];
      if (roll <= 0) { chosen = table[i].type; break; }
    }

    this.powerUps.push(this.powerUpPool.acquire(x, y, chosen));
  }

  // ─── Collisions ──────────────────────────────────────────────────────────────

  checkCollisions() {
    if (this.player.isDead) return;
    const px = this.player.x, py = this.player.y;

    // Power-ups
    for (const p of this.powerUps) {
      if (!p.active) continue;
      if (circleIntersect(px, py, 20, p.x, p.y, p.radius)) {
        p.active = false;
        if (p.type === 'screen_nuke') this.triggerScreenNuke();
        else this.applyPowerUp(p.type);
      }
    }

    // Laser
    if (this.player.laserActive) {
      const lr = { x: px - 8, y: 0, w: 16, h: py };
      const hitBox = (ex: number, ey: number, ew: number, eh: number) =>
        rectIntersect(lr.x, lr.y, lr.w, lr.h, ex - ew / 2, ey - eh / 2, ew, eh);

      // Laser scales more gently than base bullets (it's already a strong,
      // continuous hit), but still needs to stay ahead of the boss HP curve.
      const laserDmg = 0.5 * (1 + (this.weaponLevel - 1) * 0.15);

      if (this.boss.active && hitBox(this.boss.x, this.boss.y, this.boss.width, this.boss.height))
        this.damageBoss(laserDmg);

      for (const e of this.enemies) {
        if (!e.active) continue;
        if (hitBox(e.x, e.y, e.width, e.height)) this.damageEnemy(e, laserDmg);
      }
    }

    // Bullets
    for (const b of this.bullets) {
      if (!b.active) continue;
      if (b.isEnemy) {
        if (rectCircleIntersect(b.x - b.width / 2, b.y - b.height / 2, b.width, b.height, px, py, 5)) {
          b.active = false;
          this.damagePlayer(b.damage);
          // Boss frost breath chills the player on hit — slows movement lerp
          // for a few seconds instead of an outright freeze.
          if (b.weaponType === 'frost' && !this.player.shieldActive) {
            this.player.chillTimer = 150;
          }
        }
      } else {
        let hit = false;
        const isPulsar    = b.weaponType === 'pulsar';
        const isLightning = b.weaponType === 'lightning';
        const isTesla     = b.weaponType === 'tesla';
        const isBomb      = b.weaponType === 'bomb';
        const isNuke      = b.weaponType === 'nuke';
        const isFrost     = b.weaponType === 'frost';
        const circR       = b.width / 2; // used for pulsar, bomb, nuke circle check

        // Hit test — pulsar/bomb/nuke use circle, others use rect
        const hitCheck = (ex: number, ey: number, ew: number, eh: number) => {
          if (isPulsar || isBomb || isNuke)
            return circleIntersect(b.x, b.y, circR, ex, ey, Math.max(ew, eh) / 2);
          return rectIntersect(b.x - b.width / 2, b.y - b.height / 2, b.width, b.height,
            ex - ew / 2, ey - eh / 2, ew, eh);
        };

        // Area blast for bomb/nuke — damages everything in radius at impact point
        const triggerBlast = (bx: number, by: number) => {
          const blastR   = isNuke ? 220 : 90;
          const blastDmg = isNuke ? b.damage : b.damage * 0.7;
          if (this.boss.active) {
            if (circleIntersect(bx, by, blastR, this.boss.x, this.boss.y, Math.max(this.boss.width, this.boss.height) / 2))
              this.damageBoss(blastDmg);
          } else {
            for (const nb of this.enemies) {
              if (!nb.active) continue;
              if (circleIntersect(bx, by, blastR, nb.x, nb.y, Math.max(nb.width, nb.height) / 2))
                this.damageEnemy(nb, blastDmg);
            }
          }
          this.spawnExplosion(bx, by, isNuke ? 'boss' : 'large');
          // Expanding shockwave ring + particle burst for visible detonation
          this.blastRings.push({ x: bx, y: by, life: 24, maxLife: 24, maxRadius: blastR, color: isNuke ? '#00ff44' : '#ff8800' });
          this.spawnParticleBurst(bx, by, isNuke ? 20 : 10,
            isNuke ? ['#00ff44', '#ffff00', '#ffffff', '#88ffff'] : ['#ff8800', '#ff4400', '#ffff00', '#ffffff']);
          this.shakeIntensity = Math.max(this.shakeIntensity, isNuke ? 14 : 7);
          this.screenFlash    = Math.max(this.screenFlash,    isNuke ? 0.3 : 0.15);
        };

        if (this.boss.active) {
          if (hitCheck(this.boss.x, this.boss.y, this.boss.width, this.boss.height)) {
            hit = true;
            this.damageBoss(b.damage);
            if (isBomb || isNuke) triggerBlast(b.x, b.y);
          }
        } else {
          for (const e of this.enemies) {
            if (!e.active) continue;
            if (hitCheck(e.x, e.y, e.width, e.height)) {
              hit = true;
              this.damageEnemy(e, b.damage);
              // Frost — freezes the enemy in place for a few seconds; regular
              // enemies only (minibosses stay mobile so they remain a threat)
              if (isFrost && e.active && !e.isMiniboss) {
                e.frozenTimer = Math.max(e.frozenTimer, 150);
                this.spawnParticleBurst(e.x, e.y, 4, ['#88eeff', '#ffffff', '#00ccff']);
              }
              // Lightning — 60% arc to enemies within 75px
              if (isLightning) {
                for (const nb of this.enemies) {
                  if (!nb.active || nb === e) continue;
                  if (circleIntersect(e.x, e.y, 75, nb.x, nb.y, Math.max(nb.width, nb.height) / 2)) {
                    this.damageEnemy(nb, b.damage * 0.6);
                    this.spawnExplosion(nb.x, nb.y, 'small');
                  }
                }
              }
              // Tesla — stronger 80% arc to enemies within 100px
              if (isTesla) {
                for (const nb of this.enemies) {
                  if (!nb.active || nb === e) continue;
                  if (circleIntersect(e.x, e.y, 100, nb.x, nb.y, Math.max(nb.width, nb.height) / 2)) {
                    this.damageEnemy(nb, b.damage * 0.8);
                    this.spawnExplosion(nb.x, nb.y, 'small');
                  }
                }
              }
              // Bomb / nuke — area blast
              if (isBomb || isNuke) triggerBlast(b.x, b.y);
              if (!isPulsar) break; // pulsar pierces; all others stop on first hit
            }
          }
        }
        if (hit && !isPulsar) b.active = false;
      }
    }

    // Missiles — scale modestly with weapon level so they stay ahead of the
    // boss HP curve at high waves without becoming trivial one-shots.
    const missileDmg = 5 * (1 + (this.weaponLevel - 1) * 0.15);
    for (const m of this.missiles) {
      if (!m.active) continue;
      let hit = false;
      if (this.boss.active) {
        if (circleIntersect(m.x, m.y, 10, this.boss.x, this.boss.y, Math.max(this.boss.width, this.boss.height) / 2)) {
          hit = true; this.damageBoss(missileDmg);
        }
      } else {
        for (const e of this.enemies) {
          if (!e.active) continue;
          if (circleIntersect(m.x, m.y, 10, e.x, e.y, Math.max(e.width, e.height) / 2)) {
            hit = true; this.damageEnemy(e, missileDmg); break;
          }
        }
      }
      if (hit) { m.active = false; this.spawnExplosion(m.x, m.y, 'small'); }
    }

    // Boss laser beam damage — check if player is in the beam's path
    if (this.boss.active && this.boss.laserActive) {
      // Beam goes from boss position along laserAngle — check proximity using cross product
      const bx = this.boss.x, by = this.boss.y;
      const ldx = Math.cos(this.boss.laserAngle);
      const ldy = Math.sin(this.boss.laserAngle);
      // Distance from player to the ray
      const pdx = px - bx, pdy = py - by;
      const dot = pdx * ldx + pdy * ldy;
      if (dot > 0) { // player is in front of laser
        const crossDist = Math.abs(pdx * ldy - pdy * ldx);
        if (crossDist < 18) { // within 18px of beam centerline
          this.damagePlayer(1); // continuous 1-damage per frame while in beam
        }
      }
    }

    // Enemy body collisions
    if (!this.boss.active) {
      for (const e of this.enemies) {
        if (!e.active) continue;
        if (rectCircleIntersect(e.x - e.width / 2, e.y - e.height / 2, e.width, e.height, px, py, 15)) {
          this.damagePlayer(100);
          this.damageEnemy(e, 100);
        }
      }
    } else {
      if (rectCircleIntersect(
        this.boss.x - this.boss.width / 2, this.boss.y - this.boss.height / 2,
        this.boss.width, this.boss.height, px, py, 15
      )) {
        this.damagePlayer(100);
      }
    }
  }

  // ─── Damage handlers ─────────────────────────────────────────────────────────

  applyPowerUp(type: PowerUpType) {
    switch (type) {
      case 'weapon_up':
        this.weaponLevel = Math.min(5, this.weaponLevel + 1);
        this.onStateChange({ weaponLevel: this.weaponLevel });
        AudioManager.play('weapon_up');
        break;
      case 'missiles':
        this.player.missileTimer = 360;
        AudioManager.play('powerup');
        break;
      case 'laser':
        this.player.laserTimer = 300;
        AudioManager.play('powerup');
        break;
      case 'health_pack':
        this.hp = Math.min(100, this.hp + 25);
        this.onStateChange({ hp: this.hp });
        this.scorePopups.push({ x: this.player.x, y: this.player.y - 30, value: 25, life: 50, maxLife: 50 });
        AudioManager.play('powerup');
        break;
      case 'shield':
        this.player.shieldTimer = 240;   // 4 seconds
        this.player.shieldActive = true;
        AudioManager.play('shield');
        break;
      case 'score_bonus': {
        const bonus = 500 * this.comboMultiplier;
        this.score += bonus;
        this.scorePopups.push({ x: this.player.x, y: this.player.y - 30, value: bonus, life: 60, maxLife: 60 });
        this.onStateChange({ score: Math.floor(this.score) });
        this.checkAndUpdateTheme();
        AudioManager.play('powerup');
        break;
      }
      case 'fire':
        // Stacks with other specials — refresh timer if already active
        this.player.fireWeaponTimer = 360;
        this.player.fireWeaponActive = true;
        this.onStateChange({ fireActive: true });
        AudioManager.play('weapon_up');
        break;
      case 'lightning':
        // Stacks with other specials — refresh timer if already active
        this.player.lightningTimer = 300;
        this.player.lightningActive = true;
        this.onStateChange({ lightningActive: true });
        AudioManager.play('weapon_up');
        break;
      case 'pulsar':
        this.player.pulsarTimer = 420;
        this.player.pulsarActive = true;
        this.onStateChange({ pulsarActive: true });
        AudioManager.play('weapon_up');
        break;
      case 'tesla':
        this.player.teslaTimer = 330;
        this.player.teslaActive = true;
        this.onStateChange({ teslaActive: true });
        AudioManager.play('weapon_up');
        break;
      case 'bomb':
        this.player.bombTimer = 300;
        this.player.bombActive = true;
        this.onStateChange({ bombActive: true });
        AudioManager.play('weapon_up');
        break;
      case 'nuke':
        this.player.nukeTimer = 240;
        this.player.nukeActive = true;
        this.onStateChange({ nukeActive: true });
        AudioManager.play('weapon_up');
        break;
      case 'scatter':
        this.player.scatterTimer = 360;
        this.player.scatterActive = true;
        this.onStateChange({ scatterActive: true });
        AudioManager.play('weapon_up');
        break;
      case 'vortex':
        this.player.vortexTimer = 360;
        this.player.vortexActive = true;
        this.onStateChange({ vortexActive: true });
        AudioManager.play('weapon_up');
        break;
      case 'frost':
        this.player.frostTimer = 360;
        this.player.frostActive = true;
        this.onStateChange({ frostActive: true });
        AudioManager.play('weapon_up');
        break;
    }
    if (type !== 'score_bonus') {
      this.score += 50;
      this.onStateChange({ score: Math.floor(this.score) });
      this.checkAndUpdateTheme();
    }
  }

  damagePlayer(dmg: number) {
    if (this.player.isDead) return;
    // Shield absorbs hit
    if (this.player.shieldActive) {
      this.shakeIntensity = 3;
      AudioManager.play('shield');
      return;
    }
    this.hp -= dmg;
    this.player.noHitStreak = 0;
    this.shakeIntensity = 12;
    AudioManager.play('player_hit');
    if (this.hp <= 0) {
      this.hp = 0;
      if (this.lives > 1) {
        // Use a life — respawn with full HP and brief invincibility
        this.lives--;
        this.hp = 100;
        this.player.shieldTimer = 180;
        this.player.shieldActive = true;
        this.screenFlash = 0.45;
        this.spawnExplosion(this.player.x, this.player.y, 'large');
        this.spawnParticleBurst(this.player.x, this.player.y, 15, ['#ff0044', '#ff8800', '#ffffff']);
        this.onStateChange({ hp: this.hp, lives: this.lives });
        AudioManager.play('explosion_large');
      } else {
        this.lives = 0;
        this.player.isDead = true;
        this.spawnExplosion(this.player.x, this.player.y, 'large');
        this.onStateChange({ hp: 0, lives: 0 });
        AudioManager.play('explosion_large');
        AudioManager.play('game_over');
        this.scheduleTimeout(() => this.onGameOver(), 1500);
      }
    } else {
      this.onStateChange({ hp: this.hp });
    }
  }

  damageEnemy(e: Enemy, dmg: number) {
    // Shields absorb damage first — hull hp is untouched until the shield breaks.
    if (e.shieldHp > 0) {
      e.shieldHp -= dmg;
      e.shieldFlashTimer = 4;
      if (e.shieldHp <= 0) {
        // Shield break: spillover damage carries into the hull, plus a small burst.
        const overflow = -e.shieldHp;
        e.shieldHp = 0;
        this.spawnParticleBurst(e.x, e.y, 8, ['#00ccff', '#88eeff', '#ffffff']);
        AudioManager.play('shield');
        if (overflow > 0) e.hp -= overflow;
      } else {
        AudioManager.play('shield');
        return;
      }
    } else {
      e.hp -= dmg;
    }
    e.flashTimer = 3;
    if (e.hp <= 0) {
      e.active = false;

      this.combo++;
      this.comboTimer = 90;
      // Faster multiplier ramp: 1 kill per step instead of 3
      this.comboMultiplier = Math.min(10, 1 + Math.floor(this.combo / 2));
      const pts = (e.isMiniboss ? 5 : e.tier) * 10 * this.comboMultiplier;

      this.score += pts;
      this.onStateChange({ score: Math.floor(this.score), combo: this.combo, comboMultiplier: this.comboMultiplier });
      this.scorePopups.push({ x: e.x, y: e.y, value: pts, life: 45, maxLife: 45 });

      // Shake scales with combo milestone + tier
      const baseShake = e.isMiniboss ? 10 : e.tier === 3 ? 6 : 4;
      const comboBonus = this.combo >= 10 ? 6 : this.combo >= 5 ? 3 : 0;
      this.shakeIntensity = baseShake + comboBonus;

      // Extra screen flash on combo milestones to make chaining feel rewarding
      if (this.combo % 5 === 0 && this.combo > 0) {
        this.screenFlash = 0.12 + Math.min(0.3, this.combo * 0.01);
      }

      this.checkAndUpdateTheme();

      // Combo milestone chime — extra layer of feedback on top of the kill explosion
      if (this.combo % 5 === 0 && this.combo > 0) {
        AudioManager.play('combo');
      }

      // Miniboss death: dramatic blackhole implosion + supernova finish + drops
      if (e.isMiniboss) {
        this.spawnExplosion(e.x, e.y, 'blackhole');
        this.pendingExplosions.push({ delay: 26, x: e.x, y: e.y, type: 'supernova' });
        this.pendingExplosions.push({ delay: 8,  x: e.x - 30, y: e.y + 15, type: 'large' });
        this.pendingExplosions.push({ delay: 16, x: e.x + 30, y: e.y + 15, type: 'large' });
        this.screenFlash = 0.5;
        this.spawnParticleBurst(e.x, e.y, 20, ['#ff4400', '#ff8800', '#ffff00']);
        this.dropPowerUp(e.x, e.y, 3);
        this.dropPowerUp(e.x - 20, e.y, 3);
        AudioManager.play('explosion_boss');
      } else {
        // Tier-3 gets extra particles
        const explosionType = e.tier === 3 ? 'large' : 'small';
        this.spawnExplosion(e.x, e.y, explosionType);
        if (e.tier === 3) {
          this.spawnParticleBurst(e.x, e.y, 12, ['#ff2222', '#ff8800', '#ffffff']);
        }
        this.dropPowerUp(e.x, e.y, e.tier);
        AudioManager.play(explosionType === 'large' ? 'explosion_large' : 'explosion_small');
      }
    }
  }

  damageBoss(dmg: number) {
    this.boss.hp -= dmg;
    this.boss.flashTimer = 3;
    this.shakeIntensity = 10;
    if (this.boss.hp <= 0) {
      const wasUltra = this.boss.isUltra;
      this.boss.active = false;
      this.score += (wasUltra ? 3000 : 1000) * this.wave;
      this.screenFlash = 1;
      // Killing any boss advances the theme
      this.advanceTheme();

      const bx = this.boss.x, by = this.boss.y;

      if (wasUltra) {
        // Ultra boss kill — grant +1 life, play extra-life sound, show banner
        this.lives = Math.min(this.maxLives, this.lives + 1);
        this.onStateChange({ score: Math.floor(this.score), lives: this.lives, isUltraBoss: false });
        this.themeAnnouncement = { text: '♥ +1 LIFE ♥', life: 180, maxLife: 180 };
        this.scheduleTimeout(() => AudioManager.play('extra_life'), 400);
        // Extra supernovas for the ultra death sequence
        this.pendingExplosions.push({ delay: 10, x: bx - 70, y: by, type: 'supernova' });
        this.pendingExplosions.push({ delay: 25, x: bx + 70, y: by, type: 'supernova' });
        this.pendingExplosions.push({ delay: 40, x: bx, y: by - 60, type: 'supernova' });
      } else {
        // Regular boss kill — score only, no life
        this.onStateChange({ score: Math.floor(this.score), isUltraBoss: false });
        this.themeAnnouncement = { text: '— BOSS DEFEATED —', life: 120, maxLife: 120 };
      }

      // Shared death finale
      this.spawnExplosion(bx, by, 'blackhole');
      this.spawnParticleBurst(bx, by, 30, ['#ff4400', '#ff8800', '#ffff00', '#ffffff', '#ff2222']);
      this.pendingExplosions.push({ delay: 8,  x: bx - 50, y: by + 10, type: 'large' });
      this.pendingExplosions.push({ delay: 16, x: bx + 50, y: by + 10, type: 'large' });
      this.pendingExplosions.push({ delay: 24, x: bx,      y: by - 30, type: 'large' });
      this.pendingExplosions.push({ delay: 32, x: bx - 30, y: by + 40, type: 'large' });
      this.pendingExplosions.push({ delay: 40, x: bx + 30, y: by + 40, type: 'large' });
      this.pendingExplosions.push({ delay: 50, x: bx,      y: by,      type: 'supernova' });
      AudioManager.play('explosion_boss');
      this.scheduleTimeout(() => AudioManager.play('explosion_boss'), 850);

      // Guaranteed multi-drop; force a health pack if player is low
      this.dropPowerUp(bx, by, 3);
      this.dropPowerUp(bx - 30, by, 3);
      this.dropPowerUp(bx + 30, by, 3);
      if (this.hp < 40) {
        this.powerUps.push(this.powerUpPool.acquire(bx, by + 30, 'health_pack'));
      }

      this.nextWaveTimer = 180;
    }
  }

  // ─── New helper methods ───────────────────────────────────────────────────────

  /** Spawn a burst of particles at (x, y) for death/impact feedback. */
  private spawnParticleBurst(x: number, y: number, count: number, colors: string[]) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 4;
      const color = colors[Math.floor(Math.random() * colors.length)];
      const life  = 20 + Math.floor(Math.random() * 30);
      const size  = 2 + Math.floor(Math.random() * 3);
      this.particles.push(this.particlePool.acquire(
        x, y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        life, color, size
      ));
    }
  }

  /** Returns true if a miniboss should appear alongside this wave's formation. */
  private shouldSpawnMiniboss(w: number): boolean {
    // Every even non-boss wave starting from wave 2
    return w >= 2 && w % 5 !== 0 && w % 2 === 0;
  }

  /** Spawn a miniboss — a large diving tier-3 enemy with boosted HP and size. */
  private spawnMiniboss(w: number) {
    const hpScale = 1 + Math.floor(w / 4);
    const mb = this.enemyPool.acquire(8888, 3, this.tierHp(3, hpScale) * 5, 0, 0, 0, 0);
    mb.isMiniboss = true;
    mb.width  = 60;
    mb.height = 60;
    mb.isDiving = true;
    mb.x = CANVAS_WIDTH / 4 + Math.random() * CANVAS_WIDTH / 2;
    mb.y = -70;
    mb.vx = (this.player.x - mb.x) * 0.008;
    mb.vy = 1.2 + this.wave * 0.04;
    this.enemies.push(mb);

    // Flash + shake on miniboss arrival
    this.screenFlash = 0.35;
    this.shakeIntensity = 8;
    this.themeAnnouncement = { text: '⚠ MINIBOSS ⚠', life: 100, maxLife: 100 };
    this.warnMarkers.push({ x: mb.x, y: 0, life: 40, maxLife: 40, type: 'boss' });
  }

  /**
   * Spawn a new wave formation WITHOUT clearing existing enemies — used for
   * overlapping waves so the player never sees an empty screen.
   */
  private spawnFormationOnly(w: number) {
    this.reinforcementSent  = false;
    this.reinforcementSent2 = false;

    // If the new wave is a boss wave, clear the screen for a cleaner fight
    if (w % 5 === 0) {
      this.enemies.forEach(e => { e.active = false; this.enemyPool.release(e); });
      this.enemies = [];
      this.formation.active = false;
      this.screenFlash = 0.5;
      this.shakeIntensity = 10;
      if (w % 10 === 0) {
        // Ultra boss — every 10 waves; defeating grants +1 life
        this.boss = createUltraBoss(w, this.currentThemeIdx);
        this.themeAnnouncement = { text: '⚡ ULTRA BOSS ⚡', life: 240, maxLife: 240 };
      } else {
        this.boss = createBoss(w, this.currentThemeIdx);
      }
      this.boss.active = true;
      AudioManager.play('boss_alarm');
      this.onStateChange({ isUltraBoss: this.boss.isUltra });
      return;
    }

    const hpScale = 1 + Math.floor(w / 4);
    const shape   = this.buildWaveShape(w);

    const lxValues = shape.map(s => s.lx);
    const minLx = Math.min(...lxValues);
    const maxLx = Math.max(...lxValues);
    const maxLy = Math.max(...shape.map(s => s.ly));

    const formW = maxLx - minLx + 50;
    const formH = maxLy + 50;

    const allEntryPatterns: EnemyFormation['entryPattern'][] = [
      'blitz', 'converge', 'pincer', 'cascade', 'drop', 'side-sweep', 'split', 'spiral',
    ];
    const entryPattern = allEntryPatterns[Math.floor(Math.random() * allEntryPatterns.length)];

    const fromLeft = Math.random() < 0.5;
    this.formation.active      = true;
    this.formation.width       = formW;
    this.formation.height      = formH;
    this.formation.x           = entryPattern === 'side-sweep'
      ? (fromLeft ? -formW - 10 : CANVAS_WIDTH + 10)
      : CANVAS_WIDTH / 2 - formW / 2;
    this.formation.y           = -formH - 50;
    this.formation.time        = 0;
    this.formation.fireTimer   = Math.max(60, 220 - w * 22);
    this.formation.rows        = Math.max(...shape.map(s => s.gridY)) + 1;
    this.formation.cols        = Math.max(...shape.map(s => s.gridX)) + 1;
    this.formation.entryPattern = entryPattern;
    this.formation.entryPhase   = 0;
    this.formation.entryStartX  = fromLeft ? -formW - 10 : CANVAS_WIDTH + 10;

    let id = 3000 + this.time;
    const newEnemies: Enemy[] = [];
    for (const s of shape) {
      const localX = s.lx - minLx;
      const hp = this.tierHp(s.tier, hpScale);
      const e = this.enemyPool.acquire(id++, s.tier, hp, s.gridX, s.gridY, localX, s.ly, this.shieldHpFor(s.tier, w, hp));
      e.x = this.formation.x + e.localX + e.width / 2;
      e.y = this.formation.y + e.localY + e.height / 2;
      this.enemies.push(e);
      newEnemies.push(e);
    }
    this.initEntryOffsets(entryPattern, newEnemies);

    if (this.shouldSpawnMiniboss(w)) {
      this.spawnMiniboss(w);
    }

    this.waveEnemyCount = this.enemies.filter(e => e.active).length;
  }

  /**
   * Set per-enemy entry offsets so they visually fly from a dramatic start
   * position into their formation slot during the entry animation.
   */
  private initEntryOffsets(pattern: EnemyFormation['entryPattern'], enemies: Enemy[]) {
    for (const e of enemies) {
      switch (pattern) {
        case 'converge': {
          // Each enemy scatters from a random angle around the canvas
          const angle = Math.random() * Math.PI * 2;
          const dist  = 260 + Math.random() * 200;
          e.entryOffsetX = Math.cos(angle) * dist;
          e.entryOffsetY = Math.sin(angle) * dist - 120;
          break;
        }
        case 'pincer': {
          // Left half sweeps from far left, right half from far right
          e.entryOffsetX = (e.localX <= 0 ? -1 : 1) * (380 + Math.random() * 80);
          e.entryOffsetY = (Math.random() - 0.5) * 50;
          break;
        }
        case 'cascade': {
          // Each row drops in sequence — deeper rows have larger Y offsets
          e.entryOffsetX = (Math.random() - 0.5) * 20;
          e.entryOffsetY = -(e.gridY * 70 + 220);
          break;
        }
        case 'side-left': {
          // All enemies fly in from the left edge
          const targetX = this.formation.x + e.localX + e.width / 2;
          e.entryOffsetX = -(targetX + 60);
          e.entryOffsetY = (Math.random() - 0.5) * 30;
          break;
        }
        case 'side-right': {
          // All enemies fly in from the right edge
          const targetX = this.formation.x + e.localX + e.width / 2;
          e.entryOffsetX = CANVAS_WIDTH + 60 - targetX;
          e.entryOffsetY = (Math.random() - 0.5) * 30;
          break;
        }
        case 'side-both': {
          // Left half of formation enters from left, right half from right
          const targetX = this.formation.x + e.localX + e.width / 2;
          const isLeftHalf = e.localX < this.formation.width / 2;
          e.entryOffsetX = isLeftHalf
            ? -(targetX + 60)
            : CANVAS_WIDTH + 60 - targetX;
          e.entryOffsetY = (Math.random() - 0.5) * 30;
          break;
        }
        default:
          e.entryOffsetX = 0;
          e.entryOffsetY = 0;
      }
    }
  }
}
