import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../utils/constants';

interface Star {
  x: number;
  y: number;
  speed: number;
  size: number;
  color: string;
  alpha: number;
  twinkleTimer: number;
}

interface Theme {
  nebColor: string;
  starAccent: string;
  name: string;
}

export class BackgroundRenderer {
  private stars: Star[] = [];
  themeIndex = 0;
  private time = 0;

  // 14 distinct zones; first 12 map to fixed THEME_THRESHOLDS, rest cycle indefinitely
  readonly themes: Theme[] = [
    { nebColor: 'rgba(50, 0, 150, 0.05)',   starAccent: '#0f0', name: 'DEEP SPACE' },
    { nebColor: 'rgba(150, 0, 50, 0.06)',   starAccent: '#f0f', name: 'NEBULA ALPHA' },
    { nebColor: 'rgba(140, 80, 0, 0.06)',   starAccent: '#ff0', name: 'AMBER ZONE' },
    { nebColor: 'rgba(0, 140, 110, 0.06)',  starAccent: '#0ff', name: 'ICE SECTOR' },
    { nebColor: 'rgba(100, 0, 200, 0.08)',  starAccent: '#a0f', name: 'VOID SECTOR' },
    { nebColor: 'rgba(200, 50, 0, 0.08)',   starAccent: '#f80', name: 'FIRE ZONE' },
    { nebColor: 'rgba(0, 80, 200, 0.09)',   starAccent: '#4af', name: 'AZURE RIFT' },
    { nebColor: 'rgba(180, 0, 180, 0.09)',  starAccent: '#f4f', name: 'CRIMSON VEIL' },
    { nebColor: 'rgba(0, 200, 80, 0.08)',   starAccent: '#4f8', name: 'EMERALD CORE' },
    { nebColor: 'rgba(200, 180, 0, 0.09)',  starAccent: '#fd2', name: 'SOLAR FLARE' },
    { nebColor: 'rgba(60, 0, 100, 0.12)',   starAccent: '#c8f', name: 'DARK MATTER' },
    { nebColor: 'rgba(0, 180, 180, 0.10)',  starAccent: '#0fe', name: 'HYPER GATE' },
    { nebColor: 'rgba(220, 80, 0, 0.11)',   starAccent: '#fa4', name: 'INFERNO BELT' },
    { nebColor: 'rgba(0, 0, 200, 0.12)',    starAccent: '#66f', name: 'OMEGA DEEP' },
  ];

  constructor() {
    const colors = ['#fff', '#0f0', '#0ff', '#f0f'];
    for (let i = 0; i < 120; i++) {
      this.stars.push({
        x: Math.random() * CANVAS_WIDTH,
        y: Math.random() * CANVAS_HEIGHT,
        speed: 0.2 + Math.random() * 0.8,
        size: 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: Math.random(),
        twinkleTimer: Math.random() * 60,
      });
    }
  }

  /** Score-driven theme change. Called by GameEngine when a threshold is crossed.
   *  Supports cycling: indices beyond the themes list wrap around the non-first themes
   *  so the player always sees a fresh zone name and nebula color at high scores. */
  setThemeByIndex(idx: number) {
    const wrapped = idx <= 0 ? 0 : ((idx - 1) % (this.themes.length - 1)) + 1;
    if (this.themeIndex === wrapped) return;
    this.themeIndex = wrapped;
    this._recolorStars();
  }

  /** Returns the theme name for any index, cycling past the defined list. */
  getThemeName(idx: number): string {
    const wrapped = idx <= 0 ? 0 : ((idx - 1) % (this.themes.length - 1)) + 1;
    return this.themes[wrapped]?.name ?? 'UNKNOWN ZONE';
  }

  /** Legacy wave-based call kept for startup initialisation (wave 1 → theme 0). */
  setTheme(_wave: number) {
    // No-op: theme is now fully score-driven. Kept for call-site compatibility.
  }

  private _recolorStars() {
    const theme = this.themes[this.themeIndex];
    const colors = ['#fff', theme.starAccent, '#0ff', '#f0f'];
    for (const star of this.stars) {
      if (Math.random() > 0.5) {
        star.color = colors[Math.floor(Math.random() * colors.length)];
      }
    }
  }

  update() {
    this.time++;

    for (const star of this.stars) {
      star.y += star.speed;
      if (star.y > CANVAS_HEIGHT) {
        star.y = 0;
        star.x = Math.random() * CANVAS_WIDTH;
      }
      star.twinkleTimer--;
      if (star.twinkleTimer <= 0) {
        star.twinkleTimer = 10 + Math.random() * 50;
        star.alpha = star.alpha === 1 ? 0.3 : 1;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    const theme = this.themes[this.themeIndex];

    // 1. Solid black
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // 2. Pixel grid
    ctx.strokeStyle = 'rgba(0,255,100,0.04)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= CANVAS_WIDTH; x += 40) {
      ctx.moveTo(x, 0); ctx.lineTo(x, CANVAS_HEIGHT);
    }
    for (let y = 0; y <= CANVAS_HEIGHT; y += 40) {
      ctx.moveTo(0, y); ctx.lineTo(CANVAS_WIDTH, y);
    }
    ctx.stroke();

    // 3. Stars (2×2 pixel blocks)
    for (const star of this.stars) {
      ctx.globalAlpha = star.alpha;
      ctx.fillStyle = star.color;
      ctx.fillRect(Math.floor(star.x), Math.floor(star.y), 2, 2);
    }
    ctx.globalAlpha = 1;

    // 4. Scrolling nebula blocks
    const n1y = (this.time * 0.2) % (CANVAS_HEIGHT * 2) - CANVAS_HEIGHT;
    ctx.fillStyle = theme.nebColor;
    ctx.fillRect(CANVAS_WIDTH * 0.1, n1y, CANVAS_WIDTH * 0.6, CANVAS_HEIGHT * 0.8);
    const n2y = (this.time * 0.3 + CANVAS_HEIGHT) % (CANVAS_HEIGHT * 2) - CANVAS_HEIGHT;
    ctx.fillRect(CANVAS_WIDTH * 0.4, n2y, CANVAS_WIDTH * 0.7, CANVAS_HEIGHT * 0.6);

    // (Scanlines and vignette are drawn in GameCanvas after the shake restore)
  }
}
