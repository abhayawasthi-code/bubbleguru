import { Body, bounceWalls, collide } from './physics';
import { COLOR_COUNT } from './engine';

export type PitBall = Body & { color: number };

/** The welcome screen's toy: bubbles that pile up and can be pushed or popped. */
export class Pit {
  balls: PitBall[] = [];
  sparks: (PitBall & { life: number })[] = [];
  private finger: Body | null = null;

  constructor(readonly width: number, readonly floor: number, count: number) {
    for (let i = 0; i < count; i++) this.drop(i, -40 - i * 55);
  }

  private drop(i: number, y: number) {
    const r = 20 + Math.random() * 20;
    this.balls.push({
      x: r + Math.random() * (this.width - r * 2),
      y,
      vx: (Math.random() - 0.5) * 120,
      vy: 0,
      r,
      color: i % COLOR_COUNT,
    });
  }

  touch(x: number, y: number, vx: number, vy: number) {
    this.finger = { x, y, vx, vy, r: 34 };
  }
  release() {
    this.finger = null;
  }

  /** Pops the bubble under the point; a new one drops in from the top. */
  pop(x: number, y: number) {
    const i = this.balls.findIndex(b => (b.x - x) ** 2 + (b.y - y) ** 2 < b.r * b.r);
    if (i < 0) return false;
    const [b] = this.balls.splice(i, 1);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const v = 120 + Math.random() * 180;
      this.sparks.push({
        ...b,
        r: 3 + Math.random() * 4,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.5,
      });
    }
    this.drop(b.color, -50);
    return true;
  }

  step(dt: number) {
    const { balls, finger } = this;
    for (const b of balls) {
      b.vy += 1500 * dt;
      b.vx *= 1 - 0.6 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) collide(balls[i], balls[j], 0.45);
      if (finger) collide({ ...finger }, balls[i], 0.3);
    }
    for (const b of balls) {
      bounceWalls(b, this.width, 0.5);
      if (b.y > this.floor - b.r) {
        b.y = this.floor - b.r;
        b.vy = b.vy > 80 ? -b.vy * 0.45 : 0;
        b.vx *= 1 - 3 * dt;
      }
    }
    this.sparks = this.sparks.filter(s => {
      s.life -= dt;
      s.vy += 600 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      return s.life > 0;
    });
  }
}
