import React from 'react';
import { Linking } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import App from '../App';

jest.mock('@react-native-async-storage/async-storage', () => {
  const data = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: async (k: string) => data.get(k) ?? null,
      setItem: async (k: string, v: string) => { data.set(k, v); },
      removeItem: async (k: string) => { data.delete(k); },
    },
  };
});
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: 'Canvas',
  Picture: 'Picture',
  useFont: () => null,
}));
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-reanimated', () => ({
  useSharedValue: (value: unknown) => ({ value }),
}));
jest.mock('../src/game/draw', () => ({
  emptyPicture: () => null,
  drawPit: () => null,
  drawGame: () => null,
}));

jest.setTimeout(30000); // the first render loads most of React Native

let app: ReactTestRenderer.ReactTestRenderer;
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const text = () => JSON.stringify(app.toJSON());
const press = async (label: string) => {
  const hits = app.root.findAll(
    n => typeof n.props.onPress === 'function' && (n.props.label === label || n.props.accessibilityLabel === label),
  );
  if (!hits.length) throw new Error(`No button "${label}"`);
  await act(async () => hits[0].props.onPress());
  await wait(50);
};

beforeEach(() => jest.useFakeTimers());
afterEach(async () => {
  await act(async () => app.unmount());
  jest.useRealTimers();
});

test('opens on the welcome screen without any login and reaches every tab', async () => {
  await act(async () => {
    app = ReactTestRenderer.create(<App />);
  });
  await wait(50);
  expect(text()).toContain('Welcome!');
  expect(text()).not.toMatch(/password|log ?in/i);

  await press("Let's play");
  expect(text()).toContain('Best score');
  for (const [tab, seen] of [
    ['Today', 'Your best runs today'],
    ['Levels', 'cleared. Win a level'],
    ['Profile', 'Games played'],
  ]) {
    await press(tab);
    expect(text()).toContain(seen);
  }

  expect(text()).not.toMatch(/coin|₹|shop|lives|contact|whatsapp|tournament|resets in/i);

  await press('Play');
  // the board is created once the phone reports its size
  const [area] = app.root.findAll(n => typeof n.props.onLayout === 'function');
  await act(async () => area.props.onLayout({ nativeEvent: { layout: { width: 400, height: 800 } } }));
  await wait(500);
  expect(text()).toContain('Drag to aim');
});

test('only open levels can be started', async () => {
  await AsyncStorage.setItem('player.v1', JSON.stringify({ cleared: 2 }));
  await act(async () => {
    app = ReactTestRenderer.create(<App />);
  });
  await wait(50);
  await press("Let's play");
  await press('Levels');
  const level = (label: string) =>
    app.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
  expect(level('Level 2, cleared').props.disabled).toBe(false);
  expect(level('Level 4, locked').props.disabled).toBe(true);
  await press('Level 3');
  const [area] = app.root.findAll(n => typeof n.props.onLayout === 'function');
  await act(async () => area.props.onLayout({ nativeEvent: { layout: { width: 400, height: 800 } } }));
  await wait(100);
  const [game] = app.root.findAll(n => /^Game board/.test(n.props.accessibilityLabel ?? ''));
  expect(game).toBeDefined();
  expect(text()).toContain('"Level ","3"');
});

test('privacy and terms open the live pages', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await act(async () => {
    app = ReactTestRenderer.create(<App />);
  });
  await wait(50);
  await press("Let's play");
  for (const page of ['privacy', 'terms']) {
    await press('Open menu');
    const label = page === 'privacy' ? 'Privacy policy' : 'Terms & conditions';
    const item = app.root.findAll(
      n =>
        n.props.accessibilityRole === 'menuitem' &&
        typeof n.props.onPress === 'function' &&
        n.findAll(c => c.props.children === label).length > 0,
    )[0];
    await act(async () => item.props.onPress());
    expect(open).toHaveBeenLastCalledWith(`https://bubblixy-985d3.web.app/${page}`);
  }
});
