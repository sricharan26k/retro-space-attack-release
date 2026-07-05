// Lightweight audio manager for game SFX + music.
// Uses pooled HTMLAudioElement instances for SFX so overlapping sounds
// (e.g. rapid fire) don't cut each other off, and two looping <audio>
// elements for music (menu / gameplay) with a simple crossfade.

export type SfxKey =
  | 'shoot'
  | 'explosion_small'
  | 'explosion_large'
  | 'explosion_boss'
  | 'powerup'
  | 'weapon_up'
  | 'player_hit'
  | 'shield'
  | 'extra_life'
  | 'boss_alarm'
  | 'combo'
  | 'menu_click'
  | 'game_over';

export type MusicKey = 'menu' | 'gameplay';

const SFX_SRC: Record<SfxKey, string> = {
  shoot: '/audio/shoot.mp3',
  explosion_small: '/audio/explosion_small.mp3',
  explosion_large: '/audio/explosion_large.mp3',
  explosion_boss: '/audio/explosion_boss.mp3',
  powerup: '/audio/powerup.mp3',
  weapon_up: '/audio/weapon_up.mp3',
  player_hit: '/audio/player_hit.mp3',
  shield: '/audio/shield.mp3',
  extra_life: '/audio/extra_life.mp3',
  boss_alarm: '/audio/boss_alarm.mp3',
  combo: '/audio/combo.mp3',
  menu_click: '/audio/menu_click.mp3',
  game_over: '/audio/game_over.mp3',
};

const MUSIC_SRC: Record<MusicKey, string> = {
  menu: '/audio/menu_theme.mp3',
  gameplay: '/audio/gameplay_theme.mp3',
};

// Per-sound base volume (0-1), tuned so louder/rarer events stand out
// and rapid-fire sounds like "shoot" don't dominate the mix.
const SFX_VOLUME: Record<SfxKey, number> = {
  shoot: 0.09,
  explosion_small: 0.16,
  explosion_large: 0.22,
  explosion_boss: 0.28,
  powerup: 0.2,
  weapon_up: 0.22,
  player_hit: 0.2,
  shield: 0.18,
  extra_life: 0.24,
  boss_alarm: 0.22,
  combo: 0.14,
  menu_click: 0.16,
  game_over: 0.24,
};

// Minimum ms between plays of the same key — prevents audio "machine gun"
// spam when many events fire in the same frame (e.g. shooting or a wave
// of simultaneous kills).
const SFX_THROTTLE_MS: Record<SfxKey, number> = {
  shoot: 70,
  explosion_small: 40,
  explosion_large: 60,
  explosion_boss: 200,
  powerup: 60,
  weapon_up: 100,
  player_hit: 120,
  shield: 150,
  extra_life: 200,
  boss_alarm: 500,
  combo: 50,
  menu_click: 0,
  game_over: 0,
};

const POOL_SIZE = 4;

class AudioManagerImpl {
  private enabled = true;
  private unlocked = false;
  private pools = new Map<SfxKey, HTMLAudioElement[]>();
  private poolIndex = new Map<SfxKey, number>();
  private lastPlayed = new Map<SfxKey, number>();
  private musicEls: Record<MusicKey, HTMLAudioElement | null> = { menu: null, gameplay: null };
  private currentMusic: MusicKey | null = null;
  private musicVolume = 0.18;

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopMusic();
    } else if (this.currentMusic) {
      this.playMusic(this.currentMusic);
    }
  }

  isEnabled() {
    return this.enabled;
  }

  /** Must be called from a user gesture (click/tap/keydown) to satisfy autoplay policies. */
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    if (this.enabled && this.currentMusic) {
      this.playMusic(this.currentMusic);
    }
  }

  private getPool(key: SfxKey): HTMLAudioElement[] {
    let pool = this.pools.get(key);
    if (!pool) {
      pool = Array.from({ length: POOL_SIZE }, () => {
        const a = new Audio(SFX_SRC[key]);
        a.preload = 'auto';
        a.volume = SFX_VOLUME[key];
        return a;
      });
      this.pools.set(key, pool);
      this.poolIndex.set(key, 0);
    }
    return pool;
  }

  /** Preload all SFX and music so first playback has no network stall. */
  preload() {
    (Object.keys(SFX_SRC) as SfxKey[]).forEach((key) => this.getPool(key));
    (Object.keys(MUSIC_SRC) as MusicKey[]).forEach((key) => this.getMusicEl(key));
  }

  play(key: SfxKey) {
    if (!this.enabled) return;
    const now = performance.now();
    const throttle = SFX_THROTTLE_MS[key] ?? 0;
    const last = this.lastPlayed.get(key) ?? 0;
    if (throttle > 0 && now - last < throttle) return;
    this.lastPlayed.set(key, now);

    const pool = this.getPool(key);
    const idx = (this.poolIndex.get(key) ?? 0) % pool.length;
    this.poolIndex.set(key, idx + 1);
    const el = pool[idx];
    try {
      el.currentTime = 0;
      void el.play().catch(() => {});
    } catch {
      // Autoplay restrictions before first user gesture — safe to ignore.
    }
  }

  private getMusicEl(key: MusicKey): HTMLAudioElement {
    let el = this.musicEls[key];
    if (!el) {
      el = new Audio(MUSIC_SRC[key]);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      this.musicEls[key] = el;
    }
    return el;
  }

  playMusic(key: MusicKey) {
    this.currentMusic = key;
    if (!this.enabled) return;

    (Object.keys(MUSIC_SRC) as MusicKey[]).forEach((k) => {
      if (k !== key) {
        const other = this.musicEls[k];
        if (other && !other.paused) {
          other.pause();
          other.currentTime = 0;
        }
      }
    });

    const el = this.getMusicEl(key);
    el.volume = this.musicVolume;
    if (el.paused) {
      void el.play().catch(() => {});
    }
  }

  stopMusic() {
    (Object.keys(this.musicEls) as MusicKey[]).forEach((k) => {
      const el = this.musicEls[k];
      if (el && !el.paused) {
        el.pause();
        el.currentTime = 0;
      }
    });
  }
}

export const AudioManager = new AudioManagerImpl();
