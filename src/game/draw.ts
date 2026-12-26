import {
  PaintStyle,
  Skia,
  SkCanvas,
  SkFont,
  SkPaint,
  SkPicture,
  StrokeCap,
  TileMode,
} from '@shopify/react-native-skia';
import { Ball, Engine, keyOf, R, W } from './engine';
import { Pit } from './pit';
import { BUBBLES, C } from '../ui/theme';

const fill = (color: string, alpha = 1) => {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(Skia.Color(color));
  p.setAlphaf(alpha);
  return p;
};
const stroke = (color: string, width: number) => {
  const p = fill(color);
  p.setStyle(PaintStyle.Stroke);
  p.setStrokeWidth(width);
  return p;
};
const mix = (hex: string, to: number, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => {
    const v = Math.floor(n / 2 ** s) % 256;
    return Math.round(v + (to - v) * k);
  };
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};

function makePaints() {
  // drawn on a unit circle, then scaled
  const glass = (hex: string) => {
    const p = fill(hex);
    p.setShader(
      Skia.Shader.MakeRadialGradient(
        { x: -0.3, y: -0.4 },
        1.5,
        [mix(hex, 255, 0.45), hex, mix(hex, 0, 0.42)].map(c => Skia.Color(c)),
        [0, 0.45, 1],
        TileMode.Clamp,
      ),
    );
    return p;
  };
  return {
    balls: BUBBLES.map(glass),
    flat: BUBBLES.map(c => fill(c)),
    bomb: glass('#2A2F45'),
    shine: fill('#FFFFFF', 0.75),
    bounce: fill('#FFFFFF', 0.1),
    white: fill('#FFFFFF'),
    spark: fill(C.sun),
    line: stroke('#FFFFFF', 3),
    danger: stroke('#FF6B63', 2.5),
    text: fill('#FFFFFF'),
    textShade: fill(C.deep),
    layer: Skia.Paint(),
  };
}
let paints: ReturnType<typeof makePaints> | null = null;
const getPaints = () => (paints ??= makePaints());

function drawBall(
  canvas: SkCanvas,
  x: number,
  y: number,
  r: number,
  ball: Ball,
  time = 0,
  stretch = 0,
  angle = 0,
) {
  const p = getPaints();
  canvas.save();
  canvas.translate(x, y);
  if (stretch) {
    const deg = (angle * 180) / Math.PI;
    canvas.rotate(deg, 0, 0);
    canvas.scale(1 + stretch, 1 - stretch);
    canvas.rotate(-deg, 0, 0);
  }
  canvas.scale(r, r);
  if (ball.type === 'rainbow') {
    canvas.save();
    canvas.rotate(time * 90, 0, 0);
    const box = Skia.XYWHRect(-1, -1, 2, 2);
    p.flat.forEach((paint, i) => canvas.drawArc(box, i * 60, 61, true, paint));
    canvas.restore();
  } else {
    canvas.drawCircle(0, 0, 1, ball.type === 'bomb' ? p.bomb : p.balls[ball.color]);
  }
  if (ball.type === 'bomb') {
    const pulse = 0.34 + 0.08 * Math.sin(time * 9);
    canvas.drawCircle(0, 0, pulse + 0.14, p.flat[5]);
    canvas.drawCircle(0, 0, pulse, p.spark);
  }
  canvas.drawOval(Skia.XYWHRect(-0.32, 0.6, 0.64, 0.22), p.bounce);
  canvas.rotate(-35, 0, 0);
  canvas.drawOval(Skia.XYWHRect(-0.34, -0.8, 0.68, 0.34), p.shine);
  canvas.restore();
}

const withAlpha = (paint: SkPaint, alpha: number) => {
  paint.setAlphaf(Math.max(0, Math.min(1, alpha)));
  return paint;
};

function record(width: number, height: number, draw: (c: SkCanvas) => void): SkPicture {
  const recorder = Skia.PictureRecorder();
  draw(recorder.beginRecording(Skia.XYWHRect(0, 0, width, height)));
  return recorder.finishRecordingAsPicture();
}

export const emptyPicture = () => record(1, 1, () => {});

export function drawPit(pit: Pit, width: number, height: number) {
  return record(width, height, canvas => {
    for (const b of pit.balls) {
      drawBall(canvas, b.x, b.y, b.r, { color: b.color, type: 'normal' });
    }
    const { flat } = getPaints();
    for (const s of pit.sparks) {
      canvas.drawCircle(s.x, s.y, s.r, withAlpha(flat[s.color], s.life * 2));
    }
    flat.forEach(p => p.setAlphaf(1));
  });
}

export function drawGame(
  g: Engine,
  width: number,
  height: number,
  scale: number,
  left: number,
  font: SkFont | null,
) {
  const p = getPaints();
  return record(width, height, canvas => {
    canvas.translate(left, 0);
    canvas.scale(scale, scale);
    if (g.shake) {
      const s = g.shake * g.shake * 7;
      canvas.translate(Math.sin(g.time * 90) * s, Math.cos(g.time * 75) * s);
    }

    // danger line, brighter when the pile gets close
    for (let x = 6; x < W; x += 20) {
      canvas.drawLine(x, g.deathLine, x + 10, g.deathLine, withAlpha(p.danger, 0.75));
    }

    const preview = g.aiming ? g.preview() : null;
    const blink = 0.35 + 0.65 * Math.abs(Math.sin(g.time * 7));

    if (preview) {
      // dots flowing along the shot's path
      let carry = 26 + ((g.time * 45) % 18);
      const { path } = preview;
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1];
        const b = path[i];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        for (; carry < len; carry += 18) {
          const k = carry / len;
          canvas.drawCircle(
            a.x + (b.x - a.x) * k,
            a.y + (b.y - a.y) * k,
            3,
            withAlpha(p.white, 0.9),
          );
        }
        carry -= len;
      }
      const at = g.cellXY(preview.ghost.row, preview.ghost.col);
      p.line.setStrokeWidth(2);
      canvas.drawCircle(at.x, at.y, R - 3, withAlpha(p.line, 0.95));
    }

    g.forEachCell((cell, row, col) => {
      const at = g.cellXY(row, col);
      if (at.y < -R * 2) return;
      const key = keyOf(row, col);
      const x = at.x + cell.ox;
      const y = at.y + cell.oy;
      const ball: Ball = { color: cell.color, type: 'normal' };
      if (preview?.pop.has(key)) {
        canvas.drawCircle(x, y, R + 2.5, withAlpha(p.white, 0.95));
      }
      if (preview?.drop.has(key)) {
        p.layer.setAlphaf(blink);
        canvas.saveLayer(p.layer, Skia.XYWHRect(x - R, y - R, R * 2, R * 2));
        drawBall(canvas, x, y, R - 0.5, ball);
        canvas.restore();
      } else {
        drawBall(canvas, x, y, R - 0.5, ball);
      }
    });

    for (const b of g.popping) {
      const swell = 1 + 0.18 * Math.max(0, 1 - b.wait * 12);
      drawBall(canvas, b.x, b.y, R * swell, { color: b.color, type: 'normal' });
    }
    for (const b of g.falling) {
      drawBall(canvas, b.x, b.y, b.r, { color: b.color, type: 'normal' });
    }

    const f = g.flying;
    if (f) {
      const paint = f.type === 'normal' ? p.flat[f.color] : p.white;
      f.trail.forEach((t, i) => {
        const k = i / f.trail.length;
        canvas.drawCircle(t.x, t.y, R * 0.85 * k, withAlpha(paint, 0.3 * k));
      });
      paint.setAlphaf(1);
      drawBall(canvas, f.x, f.y, R - 0.5, f, g.time, 0.12, Math.atan2(f.vy, f.vx));
    }

    for (const r of g.rings) {
      const k = 1 - (1 - r.t) ** 3;
      p.line.setStrokeWidth(5 * (1 - r.t) + 0.5);
      canvas.drawCircle(r.x, r.y, r.size * k, withAlpha(p.line, 0.8 * (1 - r.t)));
    }
    for (const s of g.particles) {
      const k = s.life / s.max;
      canvas.drawCircle(s.x, s.y, s.r * k, p.flat[s.color]);
    }

    // launcher: a white cradle that kicks back when it fires
    const { shooterX: sx, shooterY: sy } = g;
    const kick = g.recoil * g.recoil * 10;
    const kx = sx - Math.cos(g.angle) * kick;
    const ky = sy - Math.sin(g.angle) * kick;
    canvas.drawCircle(kx, ky, R + 11, withAlpha(p.white, 0.16));
    canvas.save();
    canvas.translate(kx, ky);
    canvas.rotate((g.angle * 180) / Math.PI + 90, 0, 0);
    p.line.setStrokeWidth(5);
    p.line.setStrokeCap(StrokeCap.Round);
    canvas.drawArc(
      Skia.XYWHRect(-R - 6, -R - 6, (R + 6) * 2, (R + 6) * 2),
      -50,
      280,
      false,
      withAlpha(p.line, 0.95),
    );
    canvas.restore();

    // the next ball rolls into the launcher
    const ease = 1 - (1 - g.loadT) ** 3;
    const nx = W - 118;
    const ny = sy + 8;
    drawBall(
      canvas,
      nx + (kx - nx) * ease,
      ny + (ky - ny) * ease,
      12 + (R - 0.5 - 12) * ease,
      g.current,
      g.time,
    );
    g.queue.forEach((ball, i) => {
      drawBall(canvas, nx + i * 34 + (1 - ease) * 30, ny, i === 0 ? 14 : 10, ball, g.time);
    });

    if (font) {
      for (const t of g.texts) {
        const w = font.measureText(t.text).width;
        const y = t.y - 60 * (1 - (1 - t.t) ** 2);
        const alpha = 1 - t.t ** 3;
        canvas.drawText(t.text, t.x - w / 2, y + 2.5, withAlpha(p.textShade, alpha), font);
        canvas.drawText(t.text, t.x - w / 2, y, withAlpha(p.text, alpha), font);
      }
    }
  });
}
