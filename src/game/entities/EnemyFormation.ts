export interface EnemyFormation {
  x: number;
  y: number;
  width: number;
  height: number;
  rows: number;
  cols: number;
  time: number;
  fireTimer: number;
  active: boolean;
  // Entry pattern fields
  entryPattern: 'drop' | 'side-sweep' | 'split' | 'spiral' | 'converge' | 'pincer' | 'cascade' | 'blitz' | 'side-left' | 'side-right' | 'side-both';
  entryPhase: number; // 0 = still entering, 1 = settled
  entryStartX: number; // used by side-sweep to know direction
}

export function createFormation(): EnemyFormation {
  return {
    x: 0,
    y: -200,
    width: 0,
    height: 0,
    rows: 0,
    cols: 0,
    time: 0,
    fireTimer: 0,
    active: false,
    entryPattern: 'drop',
    entryPhase: 0,
    entryStartX: 0,
  };
}
