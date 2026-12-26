import React, { useRef, useState } from 'react';
import { GestureResponderEvent, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Canvas, Picture } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePlayer } from '../data/PlayerContext';
import { DEFAULT_NAME } from '../data/player';
import { drawPit, emptyPicture } from '../game/draw';
import { FixedStep } from '../game/physics';
import { Pit } from '../game/pit';
import { useFrameLoop } from '../game/useFrameLoop';
import { useNav } from '../navigation';
import { Button, buzz, Rise, T } from '../ui/kit';
import { C } from '../ui/theme';

const PANEL = 196;

export function Welcome() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { navigate } = useNav();
  const { player } = usePlayer();
  const known = player.name !== DEFAULT_NAME;

  const panel = PANEL + insets.bottom;
  const [pit] = useState(() => new Pit(width, height - panel, Math.round(width / 15)));
  const [clock] = useState(() => new FixedStep(1 / 180));
  const [first] = useState(emptyPicture);
  const picture = useSharedValue(first);
  const finger = useRef({ x: 0, y: 0, t: 0, startX: 0, startY: 0 });

  useFrameLoop(elapsed => {
    clock.advance(elapsed, dt => pit.step(dt));
    picture.value = drawPit(pit, width, height);
  });

  const point = (e: GestureResponderEvent) => ({
    x: e.nativeEvent.pageX,
    y: e.nativeEvent.pageY,
    t: e.nativeEvent.timestamp,
  });

  return (
    <View style={styles.fill}>
      <View
        style={StyleSheet.absoluteFill}
        importantForAccessibility="no-hide-descendants"
        onStartShouldSetResponder={() => true}
        onResponderGrant={e => {
          const p = point(e);
          finger.current = { ...p, startX: p.x, startY: p.y };
        }}
        onResponderMove={e => {
          const p = point(e);
          const last = finger.current;
          const dt = Math.max(8, p.t - last.t) / 1000;
          pit.touch(p.x, p.y, (p.x - last.x) / dt, (p.y - last.y) / dt);
          finger.current = { ...last, ...p };
        }}
        onResponderRelease={e => {
          pit.release();
          const p = point(e);
          const f = finger.current;
          if (Math.hypot(p.x - f.startX, p.y - f.startY) < 10 && pit.pop(p.x, p.y)) buzz(15);
        }}
        onResponderTerminate={() => pit.release()}
      >
        <Canvas style={styles.fill}>
          <Picture picture={picture} />
        </Canvas>
      </View>

      <View style={[styles.title, { top: insets.top + height * 0.08 }]} pointerEvents="none">
        <Word text="BUBBLIXY" delay={150} />
      </View>

      <Rise from={panel} style={[styles.panel, { height: panel, paddingBottom: insets.bottom + 16 }]}>
        <T size={24} center color={C.navy} numberOfLines={1}>
          {known ? `Welcome back, ${player.name}!` : 'Welcome!'}
        </T>
        <T size={16} medium center color={C.ink}>
          Match three or more bubbles to pop them.
        </T>
        <Button big tone="sun" icon="play" label="Let's play" onPress={() => navigate('home')} style={styles.cta} />
      </Rise>
    </View>
  );
}

function Word({ text, delay }: { text: string; delay: number }) {
  return (
    <View style={styles.word} accessible accessibilityLabel={text}>
      {text.split('').map((letter, i) => (
        <Rise key={i} delay={delay + i * 55} from={-220}>
          <T size={58} color={C.white} maxFontSizeMultiplier={1} style={styles.letter}>
            {letter}
          </T>
        </Rise>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  title: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  word: { flexDirection: 'row' },
  letter: {
    lineHeight: 62,
    textShadowColor: C.deep,
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 1,
  },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: C.white,
    paddingHorizontal: 24,
    paddingTop: 20,
    gap: 4,
  },
  cta: { marginTop: 12, width: '100%', maxWidth: 420, alignSelf: 'center' },
});
