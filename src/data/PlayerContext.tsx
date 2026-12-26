import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  applyClear,
  applyScore,
  newPlayer,
  Player,
  Reward,
} from './player';
import { repository } from './repository';

type PlayerStore = {
  player: Player;
  rename(name: string): void;
  submitScore(score: number): Reward;
  clearLevel(level: number): void;
  reset(): void;
};

const Context = createContext<PlayerStore | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [player, setPlayer] = useState<Player | null>(null);
  const current = useRef<Player>(newPlayer());
  const writes = useRef<Promise<void>>(Promise.resolve());

  // writes run one after another so an older state never lands last
  const queue = useCallback((write: () => Promise<void>) => {
    writes.current = writes.current
      .then(write)
      .catch(e => console.warn('Could not save player data', e));
  }, []);

  const update = useCallback(
    (next: Player) => {
      current.current = next;
      setPlayer(next);
      queue(() => repository.save(next));
    },
    [queue],
  );

  useEffect(() => {
    let active = true;
    repository
      .load()
      .catch(e => {
        console.warn('Could not load player data', e);
        return newPlayer();
      })
      .then(loaded => {
        if (!active) return;
        current.current = loaded;
        setPlayer(loaded);
      });
    return () => {
      active = false;
    };
  }, []);

  const store = useMemo<PlayerStore | null>(
    () =>
      player && {
        player,
        rename: name => update({ ...current.current, name }),
        submitScore: score => {
          const result = applyScore(current.current, score);
          update(result.player);
          return result.reward;
        },
        clearLevel: level => {
          if (level > current.current.cleared) update(applyClear(current.current, level));
        },
        reset: () => {
          current.current = newPlayer();
          setPlayer(current.current);
          queue(() => repository.clear());
        },
      },
    [player, update, queue],
  );

  // storage answers within a frame or two; show nothing until it does
  return store && <Context.Provider value={store}>{children}</Context.Provider>;
}

export function usePlayer() {
  const store = useContext(Context);
  if (!store) throw new Error('usePlayer needs a PlayerProvider');
  return store;
}
