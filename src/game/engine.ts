import { Body, bounceWalls, clamp, collide } from './physics';

/* ---------- board geometry (logical units, scaled to the screen) ---------- */
export const W = 360;
export const R = 18;
const TILE = R * 2;
const ROW_H = Math.round(TILE * 0.866);
const COLS = 10; // fills the full width
const TOP_MARGIN = R + 4;

/* ---------- balancing ---------- */
export const COLOR_COUNT = 6;
export const LEVEL_COUNT = 50;
/**
 * Later levels start with more rows, use more colours and push new rows sooner.
 * `newRows` is limited so that every level can be finished.
 */
export const levelRules = (level: number) => ({
  rows: Math.min(4 + Math.floor((level - 1) / 10), 8),
  colors: Math.min(3 + Math.floor((level - 1) / 8), COLOR_COUNT),
  shotsPerRow: Math.max(10 - Math.floor((level - 1) / 10), 6),
  newRows: 1 + Math.floor((level - 1) / 5),
});
const BOMB_CHANCE = 0.06;
const RAINBOW_CHANCE = 0.06;
const SPEED = 900;
const GRAVITY = 1500;
const MIN_ANGLE = 0.2; // never shoot flat or downwards

export type BallType = 'normal' | 'bomb' | 'rainbow';
export type Ball = { color: number; type: BallType };
/** ox/oy is the spring offset from the cell's rest position. */
export type Cell = {
  color: number;
  ox: number;
  oy: number;
  vx: number;
  vy: number;
};
export type Flying = Body & Ball & { trail: { x: number; y: number }[] };
export type Falling = Body & { color: number; bounces: number };
export type Popping = { x: number; y: number; color: number; wait: number };
export type Particle = Body & { color: number; life: number; max: number };
export type Ring = { x: number; y: number; t: number; size: number };
export type FloatText = { x: number; y: number; t: number; text: string };
export type Pos = { row: number; col: number };
export type Status = 'playing' | 'cleared' | 'lost';
export type Preview = {
  path: { x: number; y: number }[];
  ghost: Pos;
  pop: Set<string>;
  drop: Set<string>;
};
export type GameEvents = {
  onScore?: (score: number) => void;
  onStatus?: (status: Status) => void;
  onImpact?: (strength: 'light' | 'pop' | 'bomb') => void;
};

export const keyOf = (row: number, col: number) => `${row},${col}`;

const PATTERNS = ['full', 'stripes', 'checker', 'diamond', 'gaps'] as const;

export class Engine {
  grid: (Cell | null)[][] = [];
  /** Flips whenever a row is pushed in on top, so existing rows keep their offset. */
  private parity = 0;
  /** The whole board sits this far above its rest position while a new row slides in. */
  slide = 0;
  private slideV = 0;

  level = 1;
  score = 0;
  shots = 0;
  status: Status = 'playing';
  private announceIn = 0;

  angle = -Math.PI / 2;
  aiming = false;
  recoil = 0;
  loadT = 1;
  shake = 0;
  time = 0;

  current: Ball;
  queue: Ball[];
  flying: Flying | null = null;
  falling: Falling[] = [];
  popping: Popping[] = [];
  particles: Particle[] = [];
  rings: Ring[] = [];
  texts: FloatText[] = [];

  private cache: { key: string; preview: Preview } | null = null;
  private version = 0;

  constructor(
    readonly H: number,
    private readonly events: GameEvents = {},
    private readonly random: () => number = Math.random,
    level = 1,
  ) {
    this.current = this.nextBall();
    this.queue = [];
    this.startLevel(level);
  }

  get rules() {
    return levelRules(this.level);
  }
  get shooterX() {
    return W / 2;
  }
  get shooterY() {
    return this.H - 46;
  }
  get deathLine() {
    return this.H - 104;
  }

  /* ---------- levels ---------- */
  startLevel(level: number) {
    this.level = level;
    this.parity = 0;
    this.shots = 0;
    this.status = 'playing';
    this.announceIn = 0;
    this.flying = null;
    this.falling = [];
    this.popping = [];
    this.angle = -Math.PI / 2;

    const pattern = PATTERNS[(level - 1) % PATTERNS.length];
    const { rows, colors } = this.rules;
    this.grid = [];
    for (let r = 0; r < rows; r++) {
      const cols = this.cols(r);
      const row: (Cell | null)[] = [];
      for (let c = 0; c < cols; c++) {
        const filled =
          pattern === 'checker'
            ? (r + c) % 2 === 0
            : pattern === 'diamond'
            ? Math.abs(c - (cols - 1) / 2) <= r + 0.5
            : pattern === 'gaps'
            ? this.random() > 0.3
            : true;
        const color = pattern === 'stripes' ? r % colors : this.randColor();
        row.push(filled ? this.cell(color) : null);
      }
      this.grid.push(row);
    }
    if (!this.grid[0].some(Boolean)) {
      this.grid[0] = this.grid[0].map(() => this.cell(this.randColor()));
    }
    // patterns with holes can leave bubbles hanging on nothing
    for (const p of this.floaters(new Set())) this.grid[p.row][p.col] = null;

    this.slide = -rows * ROW_H - TILE;
    this.slideV = 0;
    this.current = this.nextBall();
    this.queue = [this.nextBall(), this.nextBall(), this.nextBall()];
    this.version++;
  }

  /** Starts the same level again with a fresh score. */
  restart() {
    this.score = 0;
    this.events.onScore?.(0);
    this.startLevel(this.level);
  }

  nextLevel() {
    this.startLevel(this.level + 1);
  }

  /* ---------- grid helpers ---------- */
  private isOdd(row: number) {
    return (row + this.parity) % 2 === 1;
  }
  cols(row: number) {
    return this.isOdd(row) ? COLS - 1 : COLS;
  }
  cellXY(row: number, col: number) {
    return {
      x: col * TILE + R + (this.isOdd(row) ? R : 0),
      y: row * ROW_H + TOP_MARGIN + this.slide,
    };
  }
  neighbours(row: number, col: number): Pos[] {
    const s = this.isOdd(row) ? 0 : -1;
    return [
      { row, col: col - 1 },
      { row, col: col + 1 },
      { row: row - 1, col: col + s },
      { row: row - 1, col: col + s + 1 },
      { row: row + 1, col: col + s },
      { row: row + 1, col: col + s + 1 },
    ].filter(p => p.row >= 0 && p.col >= 0 && p.col < this.cols(p.row));
  }
  at(p: Pos): Cell | null {
    return this.grid[p.row]?.[p.col] ?? null;
  }
  forEachCell(fn: (cell: Cell, row: number, col: number) => void) {
    this.grid.forEach((cells, row) =>
      cells.forEach((cell, col) => cell && fn(cell, row, col)),
    );
  }
  get remaining() {
    let n = 0;
    this.forEachCell(() => n++);
    return n;
  }

  private cell(color: number): Cell {
    return { color, ox: 0, oy: 0, vx: 0, vy: 0 };
  }
  private randColor() {
    return Math.floor(this.random() * this.rules.colors);
  }
  private nextBall(): Ball {
    const roll = this.random();
    if (roll < BOMB_CHANCE) return { color: 0, type: 'bomb' };
    if (roll < BOMB_CHANCE + RAINBOW_CHANCE) return { color: 0, type: 'rainbow' };
    const live = new Set<number>();
    this.forEachCell(c => live.add(c.color));
    const colors = [...live];
    return {
      color: colors.length
        ? colors[Math.floor(this.random() * colors.length)]
        : this.randColor(),
      type: 'normal',
    };
  }

  /** Closest empty cell that is attached to the ceiling or to another bubble. */
  landingCell(x: number, y: number): Pos {
    let best: Pos = { row: 0, col: 0 };
    let bestD = Infinity;
    for (let row = 0; row <= this.grid.length; row++) {
      for (let col = 0; col < this.cols(row); col++) {
        if (this.at({ row, col })) continue;
        const p = this.cellXY(row, col);
        const d = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d >= bestD) continue;
        if (row > 0 && !this.neighbours(row, col).some(n => this.at(n))) continue;
        bestD = d;
        best = { row, col };
      }
    }
    return best;
  }

  /** Same-colour group if a bubble of `color` were placed at `from`. */
  cluster(from: Pos, color: number): Pos[] {
    const seen = new Set([keyOf(from.row, from.col)]);
    const out = [from];
    for (let i = 0; i < out.length; i++) {
      for (const n of this.neighbours(out[i].row, out[i].col)) {
        const key = keyOf(n.row, n.col);
        if (seen.has(key) || this.at(n)?.color !== color) continue;
        seen.add(key);
        out.push(n);
      }
    }
    return out;
  }

  /** Bubbles that lose their link to the ceiling once `removed` are gone. */
  floaters(removed: Set<string>): Pos[] {
    const held = new Set<string>();
    const queue: Pos[] = [];
    const visit = (p: Pos) => {
      const key = keyOf(p.row, p.col);
      if (held.has(key) || removed.has(key) || !this.at(p)) return;
      held.add(key);
      queue.push(p);
    };
    for (let col = 0; col < this.cols(0); col++) visit({ row: 0, col });
    for (let i = 0; i < queue.length; i++) {
      this.neighbours(queue[i].row, queue[i].col).forEach(visit);
    }
    const out: Pos[] = [];
    this.forEachCell((_, row, col) => {
      const key = keyOf(row, col);
      if (!held.has(key) && !removed.has(key)) out.push({ row, col });
    });
    return out;
  }

  /** What a ball landing on `cell` clears: directly popped + left hanging. */
  private resolve(ball: Ball, cell: Pos): { color: number; pop: Pos[]; drop: Pos[] } {
    let color = ball.color;
    let pop: Pos[];
    if (ball.type === 'bomb') {
      pop = this.neighbours(cell.row, cell.col).filter(n => this.at(n));
    } else {
      pop = this.cluster(cell, color);
      if (ball.type === 'rainbow') {
        // becomes whichever neighbouring colour makes the biggest group
        pop = [cell];
        for (const n of this.neighbours(cell.row, cell.col)) {
          const c = this.at(n)?.color;
          if (c === undefined) continue;
          const group = this.cluster(cell, c);
          if (group.length > pop.length) {
            pop = group;
            color = c;
          }
        }
      }
      if (pop.length < 3) pop = [];
    }
    const drop = pop.length
      ? this.floaters(new Set(pop.map(p => keyOf(p.row, p.col))))
      : [];
    return { color, pop, drop };
  }

  /* ---------- aiming ---------- */
  aimAt(x: number, y: number) {
    const a = Math.atan2(y - this.shooterY, x - this.shooterX);
    // straight down and beyond maps to the nearer side
    const up = a > Math.PI / 2 ? a - Math.PI * 2 : a;
    this.angle = clamp(up, -Math.PI + MIN_ANGLE, -MIN_ANGLE);
  }

  private touches(x: number, y: number) {
    if (y <= TOP_MARGIN + Math.min(0, this.slide)) return true;
    for (let row = 0; row < this.grid.length; row++) {
      const cells = this.grid[row];
      const first = this.cellXY(row, 0);
      if (Math.abs(first.y - y) > TILE) continue;
      for (let col = 0; col < cells.length; col++) {
        if (!cells[col]) continue;
        const dx = first.x + col * TILE - x;
        const dy = first.y - y;
        if (dx * dx + dy * dy < (TILE - 4) * (TILE - 4)) return true;
      }
    }
    return false;
  }

  preview(): Preview | null {
    if (this.flying || this.status !== 'playing' || this.slide < -1) return null;
    const key = `${this.angle}|${this.version}`;
    if (this.cache?.key === key) return this.cache.preview;

    let x = this.shooterX;
    let y = this.shooterY;
    let dx = Math.cos(this.angle) * 5;
    const dy = Math.sin(this.angle) * 5;
    const path = [{ x, y }];
    for (let i = 0; i < 2000 && !this.touches(x, y); i++) {
      x += dx;
      y += dy;
      if (x < R || x > W - R) {
        x = clamp(x, R, W - R);
        dx = -dx;
        path.push({ x, y });
      }
    }
    path.push({ x, y });

    const ghost = this.landingCell(x, y);
    const { pop, drop } = this.resolve(this.current, ghost);
    const keys = (list: Pos[]) => new Set(list.map(p => keyOf(p.row, p.col)));
    const preview = { path, ghost, pop: keys(pop), drop: keys(drop) };
    this.cache = { key, preview };
    return preview;
  }

  /* ---------- player actions ---------- */
  shoot() {
    if (this.flying || this.status !== 'playing' || this.slide < -1) return false;
    this.flying = {
      ...this.current,
      x: this.shooterX,
      y: this.shooterY,
      vx: Math.cos(this.angle) * SPEED,
      vy: Math.sin(this.angle) * SPEED,
      r: R,
      trail: [],
    };
    this.current = this.queue.shift()!;
    this.queue.push(this.nextBall());
    this.recoil = 1;
    this.loadT = 0;
    this.version++;
    return true;
  }

  /** Trade the loaded ball with the next one in the queue. */
  swap() {
    if (this.flying || this.status !== 'playing') return;
    [this.current, this.queue[0]] = [this.queue[0], this.current];
    this.loadT = 0;
    this.version++;
  }

  /* ---------- landing ---------- */
  private land(f: Flying) {
    const pos = this.landingCell(f.x, f.y);
    while (this.grid.length <= pos.row) this.grid.push([]);
    const { color, pop, drop } = this.resolve(f, pos);
    const rest = this.cellXY(pos.row, pos.col);

    if (f.type !== 'bomb') {
      const cell = this.cell(color);
      cell.ox = f.x - rest.x;
      cell.oy = f.y - rest.y;
      const row = this.grid[pos.row];
      while (row.length <= pos.col) row.push(null);
      row[pos.col] = cell;
    }

    // shockwave: push nearby bubbles away, their springs pull them back
    const reach = f.type === 'bomb' ? 190 : 100;
    const force = f.type === 'bomb' ? 420 : 170;
    this.forEachCell((cell, row, col) => {
      const p = this.cellXY(row, col);
      const dx = p.x - rest.x;
      const dy = p.y - rest.y;
      const d = Math.hypot(dx, dy);
      if (d < 1 || d > reach) return;
      const k = (force * (1 - d / reach)) / d;
      cell.vx += dx * k;
      cell.vy += dy * k;
    });

    if (f.type === 'bomb') {
      this.rings.push({ x: f.x, y: f.y, t: 0, size: 130 });
      this.shake = 1;
      this.burst(f.x, f.y, 0, 14);
    }

    pop.forEach((p, i) => {
      const cell = this.at(p)!;
      const at = this.cellXY(p.row, p.col);
      const wait = f.type === 'bomb' ? 0.02 : 0.03 + i * 0.035;
      this.popping.push({ ...at, color: cell.color, wait });
      this.grid[p.row][p.col] = null;
    });
    for (const p of drop) {
      const cell = this.at(p)!;
      this.falling.push({
        ...this.cellXY(p.row, p.col),
        vx: (this.random() - 0.5) * 160,
        vy: -60 - this.random() * 120,
        r: R - 1,
        color: cell.color,
        bounces: 0,
      });
      this.grid[p.row][p.col] = null;
    }

    const cleared = pop.length + drop.length;
    if (cleared) {
      this.score += cleared * 10;
      this.texts.push({
        x: clamp(rest.x, 50, W - 50),
        y: rest.y,
        t: 0,
        text: `+${cleared * 10}`,
      });
      this.events.onScore?.(this.score);
    }
    this.events.onImpact?.(f.type === 'bomb' ? 'bomb' : cleared ? 'pop' : 'light');
    this.afterShot();
  }

  private afterShot() {
    this.version++;
    if (this.remaining === 0) return this.finish('cleared');

    this.shots++;
    const { shotsPerRow, newRows } = this.rules;
    if (this.shots % shotsPerRow === 0 && this.shots <= shotsPerRow * newRows) this.addTopRow();

    let lowest = 0;
    this.forEachCell((_, row) => (lowest = Math.max(lowest, row)));
    if (lowest * ROW_H + TOP_MARGIN + R >= this.deathLine) this.finish('lost');
  }

  private addTopRow() {
    this.parity = 1 - this.parity;
    this.grid.unshift(
      Array.from({ length: this.cols(0) }, () => this.cell(this.randColor())),
    );
    this.slide -= ROW_H;
    this.version++;
  }

  private finish(status: Status) {
    this.status = status;
    this.announceIn = 1; // let the last bubbles pop and fall first
  }

  private burst(x: number, y: number, color: number, count: number) {
    for (let i = 0; i < count; i++) {
      const a = this.random() * Math.PI * 2;
      const v = 60 + this.random() * 210;
      const max = 0.35 + this.random() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 50,
        r: 2 + this.random() * 4,
        color,
        life: max,
        max,
      });
    }
  }

  /* ---------- simulation ---------- */
  step(dt: number) {
    this.time += dt;
    this.recoil = Math.max(0, this.recoil - dt * 5);
    this.loadT = Math.min(1, this.loadT + dt * 6);
    this.shake = Math.max(0, this.shake - dt * 3);

    // new rows slide in on a critically damped spring
    if (this.slide !== 0) {
      this.slideV += (-this.slide * 130 - this.slideV * 23) * dt;
      this.slide += this.slideV * dt;
      if (Math.abs(this.slide) < 0.2 && Math.abs(this.slideV) < 2) {
        this.slide = 0;
        this.slideV = 0;
      }
      this.version++;
    }

    this.forEachCell(c => {
      if (!c.ox && !c.oy && !c.vx && !c.vy) return;
      c.vx += (-c.ox * 520 - c.vx * 16) * dt;
      c.vy += (-c.oy * 520 - c.vy * 16) * dt;
      c.ox += c.vx * dt;
      c.oy += c.vy * dt;
      if (Math.abs(c.ox) + Math.abs(c.oy) < 0.05 && Math.abs(c.vx) + Math.abs(c.vy) < 1) {
        c.ox = c.oy = c.vx = c.vy = 0;
      }
    });

    const f = this.flying;
    if (f) {
      f.trail.push({ x: f.x, y: f.y });
      if (f.trail.length > 14) f.trail.shift();
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      bounceWalls(f, W, 1);
      if (this.touches(f.x, f.y)) {
        this.flying = null;
        this.land(f);
      }
    }

    this.popping = this.popping.filter(p => {
      p.wait -= dt;
      if (p.wait > 0) return true;
      this.burst(p.x, p.y, p.color, 9);
      this.rings.push({ x: p.x, y: p.y, t: 0, size: 34 });
      return false;
    });

    for (let i = 0; i < this.falling.length; i++) {
      const b = this.falling[i];
      b.vy += GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      bounceWalls(b, W, 0.7);
      for (let j = i + 1; j < this.falling.length; j++) collide(b, this.falling[j], 0.6);
      if (b.y > this.H - b.r && b.vy > 0) {
        b.y = this.H - b.r;
        b.vy *= -0.5;
        b.bounces++;
      }
    }
    this.falling = this.falling.filter(b => {
      if (b.bounces < 2) return true;
      this.burst(b.x, b.y, b.color, 7);
      return false;
    });

    this.particles = this.particles.filter(p => {
      p.life -= dt;
      p.vy += 500 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return p.life > 0;
    });
    this.rings = this.rings.filter(r => (r.t += dt * 2.8) < 1);
    this.texts = this.texts.filter(t => (t.t += dt * 1.1) < 1);

    if (this.announceIn > 0) {
      this.announceIn -= dt;
      if (this.announceIn <= 0) this.events.onStatus?.(this.status);
    }
  }
}
