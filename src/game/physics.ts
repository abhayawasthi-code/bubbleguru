export type Body = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
};

export const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

/** Separate two overlapping circles and exchange momentum (mass ~ area). */
export function collide(a: Body, b: Body, restitution: number) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const min = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min) return false;

  const d = Math.sqrt(d2) || 0.001;
  const nx = d2 ? dx / d : 1;
  const ny = dy / d;
  const ma = a.r * a.r;
  const mb = b.r * b.r;
  const total = ma + mb;

  const overlap = min - d;
  a.x -= nx * overlap * (mb / total);
  a.y -= ny * overlap * (mb / total);
  b.x += nx * overlap * (ma / total);
  b.y += ny * overlap * (ma / total);

  const approach = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (approach < 0) {
    // slow contacts do not bounce, otherwise a resting pile jitters forever
    const e = approach < -60 ? restitution : 0;
    const j = -(1 + e) * approach;
    a.vx -= j * nx * (mb / total);
    a.vy -= j * ny * (mb / total);
    b.vx += j * nx * (ma / total);
    b.vy += j * ny * (ma / total);
  }
  return true;
}

/** Bounce off the left and right walls. */
export function bounceWalls(b: Body, width: number, restitution: number) {
  if (b.x < b.r) {
    b.x = b.r;
    b.vx = Math.abs(b.vx) * restitution;
  } else if (b.x > width - b.r) {
    b.x = width - b.r;
    b.vx = -Math.abs(b.vx) * restitution;
  }
}

/** Runs `step` at a fixed rate whatever the display's frame rate is. */
export class FixedStep {
  private left = 0;
  constructor(private readonly dt: number) {}

  advance(elapsed: number, step: (dt: number) => void) {
    // a long pause (app in background) must not be simulated in one go
    this.left += Math.min(elapsed, 0.05);
    while (this.left >= this.dt) {
      this.left -= this.dt;
      step(this.dt);
    }
  }
}
