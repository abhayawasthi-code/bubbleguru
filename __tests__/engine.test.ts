import { Engine, keyOf, LEVEL_COUNT, levelRules } from '../src/game/engine';
import { applyClear, applyScore, newPlayer, openLevel, todaysRuns } from '../src/data/player';

const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const run = (g: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 120; i++) g.step(1 / 120);
};
const make = (seed = 7, events = {}) => {
  const g = new Engine(640, events, seeded(seed));
  run(g, 2);
  return g;
};
const cell = (color: number) => ({ color, ox: 0, oy: 0, vx: 0, vy: 0 });
const clear = (g: Engine) => {
  g.grid = [Array(9).fill(null)];
};
const load = (g: Engine, color: number, type: 'normal' | 'bomb' | 'rainbow' = 'normal') => {
  g.current = { color, type };
};

test('no level starts with bubbles hanging on nothing', () => {
  for (let seed = 1; seed < 30; seed++) {
    const g = make(seed);
    for (let level = 1; level <= LEVEL_COUNT; level++) {
      g.startLevel(level);
      expect(g.remaining).toBeGreaterThan(0);
      expect(g.floaters(new Set())).toEqual([]);
    }
  }
});

test('neighbour links are symmetric and one bubble apart, before and after a new row', () => {
  const g = make();
  const check = () =>
    g.forEachCell((_, row, col) => {
      const a = g.cellXY(row, col);
      for (const n of g.neighbours(row, col)) {
        const b = g.cellXY(n.row, n.col);
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(36, 0);
        expect(g.neighbours(n.row, n.col)).toContainEqual({ row, col });
      }
    });
  check();
  const before = g.cellXY(1, 0).x;
  (g as any).addTopRow();
  run(g, 2);
  expect(g.cellXY(2, 0).x).toBe(before); // old rows must not jump sideways
  check();
});

test('a match of three pops, scores and drops what hung below', () => {
  const onScore = jest.fn();
  const onStatus = jest.fn();
  const g = make(3, { onScore, onStatus });
  clear(g);
  g.grid[0][4] = cell(1);
  g.grid[0][5] = cell(1);
  g.grid.push(Array(8).fill(null));
  g.grid[1][5] = cell(2); // hangs from 0,5 only
  load(g, 1);
  g.aimAt(130, 22);
  g.shoot();
  run(g, 1);
  expect(g.score).toBe(40);
  expect(g.remaining).toBe(0);
  expect(onScore).toHaveBeenLastCalledWith(40);
  run(g, 2);
  expect(onStatus).toHaveBeenCalledWith('cleared');
});

test('two of a colour stay', () => {
  const g = make();
  clear(g);
  g.grid[0][4] = cell(1);
  load(g, 1);
  g.shoot();
  run(g, 1);
  expect(g.remaining).toBe(2);
  expect(g.score).toBe(0);
});

test('bomb clears its neighbours, rainbow joins the biggest group', () => {
  const g = make();
  clear(g);
  g.grid[0][4] = cell(1);
  g.grid[0][8] = cell(2);
  load(g, 0, 'bomb');
  g.shoot();
  run(g, 1);
  expect(g.remaining).toBe(1);

  clear(g);
  g.grid[0][3] = cell(2);
  g.grid[0][4] = cell(2);
  g.grid[0][5] = cell(3);
  load(g, 0, 'rainbow');
  g.shoot();
  run(g, 1);
  expect(g.remaining).toBe(1);
});

test('the preview matches where the ball really lands', () => {
  for (let seed = 1; seed < 60; seed++) {
    const g = make(seed);
    load(g, 5);
    g.aimAt(seed * 6, 100);
    const { ghost, pop, drop } = g.preview()!;
    const before = g.remaining;
    g.shoot();
    for (let i = 0; i < 600 && g.flying; i++) g.step(1 / 120);
    expect(g.flying).toBeNull();
    if (pop.size) {
      // `pop` also holds the shot ball itself
      expect(g.remaining).toBe(before + 1 - pop.size - drop.size);
    } else {
      expect(g.at(ghost)).not.toBeNull();
    }
    expect(pop.size === 0 || pop.has(keyOf(ghost.row, ghost.col))).toBe(true);
  }
});

test('random play never corrupts the board', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const rnd = seeded(seed * 99);
    const g = make(seed);
    let shots = 0;
    while (g.status === 'playing' && shots < 400) {
      g.aimAt(rnd() * 360, rnd() * 400);
      if (rnd() < 0.2) g.swap();
      if (g.shoot()) shots++;
      run(g, 0.5);
      g.grid.forEach((row, r) => expect(row.length).toBeLessThanOrEqual(g.cols(r)));
      if (!g.flying) expect(g.floaters(new Set())).toEqual([]);
    }
    run(g, 8);
    expect(g.falling.length + g.particles.length + g.rings.length + g.popping.length).toBe(0);
  }
});

test('scores keep the best and the daily list forgets yesterday', () => {
  const day = 86400000;
  const now = new Date(2026, 5, 10, 12).getTime();
  const a = applyScore(newPlayer(), 1250, now - day);
  expect(a.reward).toEqual({ newBest: true });
  const b = applyScore(a.player, 300, now);
  expect(b.reward.newBest).toBe(false);
  expect(b.player.bestScore).toBe(1250);
  expect(todaysRuns(b.player, now).map(r => r.score)).toEqual([300]);
});

test('winning a level opens only the next one', () => {
  const start = newPlayer();
  expect(openLevel(start)).toBe(1);
  const one = applyClear(start, 1);
  expect(openLevel(one)).toBe(2);
  expect(openLevel(applyClear(applyClear(one, 2), 1))).toBe(3); // replaying never locks levels
  expect(openLevel(applyClear(one, LEVEL_COUNT))).toBe(LEVEL_COUNT);
});

test('a level uses only its own colours and restart stays on it', () => {
  const g = new Engine(640, {}, seeded(5), 9);
  g.restart();
  expect(g.level).toBe(9);
  (g as any).addTopRow();
  g.forEachCell(c => expect(c.color).toBeLessThan(levelRules(9).colors));
});

test('new rows stop coming, so every level can be finished', () => {
  for (const level of [1, 25, LEVEL_COUNT]) {
    const g = new Engine(100000, {}, seeded(level), level); // far too tall to lose
    const { shotsPerRow, newRows } = levelRules(level);
    const addRow = jest.spyOn(g as any, 'addTopRow');
    for (let i = 0; i < shotsPerRow * (newRows + 5); i++) (g as any).afterShot();
    expect(addRow).toHaveBeenCalledTimes(newRows);
  }
});
