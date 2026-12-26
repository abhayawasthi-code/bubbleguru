import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { BackHandler } from 'react-native';

export type Route =
  | 'welcome'
  | 'home'
  | 'game'
  | 'tournament'
  | 'levels'
  | 'profile'
  | 'reset';

type Nav = {
  route: Route;
  /** The level picked for the game; null means the furthest open one. */
  level: number | null;
  navigate(to: Route, level?: number): void;
  back(): void;
};
const Context = createContext<Nav | null>(null);

/** Home is always the root of the stack; back from Home leaves the app. */
export function NavigationProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<Route[]>(['welcome']);
  const [level, setLevel] = useState<number | null>(null);
  const route = stack[stack.length - 1];

  const navigate = useCallback((to: Route, picked?: number) => {
    setLevel(picked ?? null);
    setStack(s =>
      to === 'home' ? ['home'] : [...s.filter(r => r !== to && r !== 'welcome' && r !== 'game'), to],
    );
  }, []);
  const back = useCallback(
    () => setStack(s => (s.length > 1 ? s.slice(0, -1) : ['home'])),
    [],
  );

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length < 2) return false;
      back();
      return true;
    });
    return () => sub.remove();
  }, [stack, back]);

  const nav = useMemo(() => ({ route, level, navigate, back }), [route, level, navigate, back]);
  return <Context.Provider value={nav}>{children}</Context.Provider>;
}

export function useNav() {
  const nav = useContext(Context);
  if (!nav) throw new Error('useNav needs a NavigationProvider');
  return nav;
}
