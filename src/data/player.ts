import { LEVEL_COUNT } from '../game/engine';

export type Run = { score: number; at: number };
export type Player = {
  name: string;
  /** Highest level won so far; the one after it is open. */
  cleared: number;
  bestScore: number;
  gamesPlayed: number;
  /** Today's best runs, highest first. */
  runs: Run[];
};
export type Reward = { newBest: boolean };

export const DEFAULT_NAME = 'Player';
export const newPlayer = (): Player => ({
  name: DEFAULT_NAME,
  cleared: 0,
  bestScore: 0,
  gamesPlayed: 0,
  runs: [],
});

const sameDay = (a: number, b: number) =>
  new Date(a).toDateString() === new Date(b).toDateString();

export const todaysRuns = (p: Player, now = Date.now()) =>
  p.runs.filter(r => sameDay(r.at, now));

export function applyScore(p: Player, score: number, now = Date.now()) {
  const reward: Reward = {
    newBest: score > p.bestScore,
  };
  const player: Player = {
    ...p,
    bestScore: Math.max(p.bestScore, score),
    gamesPlayed: p.gamesPlayed + 1,
    runs: [...todaysRuns(p, now), { score, at: now }]
      .sort((a, b) => b.score - a.score)
      .slice(0, 10),
  };
  return { player, reward };
}

/** The furthest level the player may start. */
export const openLevel = (p: Player) => Math.min(p.cleared + 1, LEVEL_COUNT);

export const applyClear = (p: Player, level: number): Player => ({
  ...p,
  cleared: Math.max(p.cleared, level),
});
