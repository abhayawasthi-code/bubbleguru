import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { usePlayer } from '../data/PlayerContext';
import { openLevel } from '../data/player';
import { Route, useNav } from '../navigation';
import { Bubble } from '../ui/Bubble';
import { IconName } from '../ui/icons';
import { Button, buzz, Icon, T } from '../ui/kit';
import { Layout } from '../ui/Layout';
import { C } from '../ui/theme';

const LINKS: { to: Route; label: string; note: string; icon: IconName }[] = [
  { to: 'levels', label: 'Levels', note: 'Win a level to open the next', icon: 'star' },
];

export function Home() {
  const { navigate } = useNav();
  const { player } = usePlayer();
  return (
    <Layout>
      <View style={styles.hero}>
        <View style={styles.row} importantForAccessibility="no-hide-descendants">
          {[1, 3, 0, 2, 4].map((c, i) => (
            <Hop key={c} index={i}>
              <Bubble color={c} size={i === 2 ? 74 : i % 2 ? 60 : 48} />
            </Hop>
          ))}
        </View>
        <T size={18} color={C.pale} medium>
          Best score
        </T>
        <T size={58} color={C.white} style={styles.best}>
          {player.bestScore.toLocaleString()}
        </T>
      </View>

      <Button big tone="sun" icon="play" label={`Play level ${openLevel(player)}`} onPress={() => navigate('game')} />

      <View style={styles.links}>
        {LINKS.map(({ to, label, note, icon }) => (
          <Pressable
            key={to}
            accessibilityRole="button"
            onPress={() => {
              buzz();
              navigate(to);
            }}
            style={({ pressed }) => [styles.link, pressed && styles.pressed]}
          >
            <View style={styles.badge}>
              <Icon name={icon} size={22} />
            </View>
            <View style={styles.fill}>
              <T size={18} color={C.navy}>
                {label}
              </T>
              <T size={14} medium color="#4A5F8A">
                {note}
              </T>
            </View>
          </Pressable>
        ))}
      </View>
    </Layout>
  );
}

/** Bounces like a dropped ball, each one a beat after the last. */
function Hop({ index, children }: { index: number; children: React.ReactNode }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const go = (toValue: number, easing: (n: number) => number) =>
      Animated.timing(v, { toValue, duration: 420, easing, useNativeDriver: true });
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(index * 130),
        go(1, Easing.out(Easing.quad)),
        go(0, Easing.in(Easing.quad)),
        Animated.delay(1700 - index * 130),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, index]);
  return (
    <Animated.View
      style={{
        transform: [
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -34] }) },
          { scaleY: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.93, 1, 1] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hero: { alignItems: 'center', paddingTop: 44, paddingBottom: 24 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, marginBottom: 22 },
  best: { lineHeight: 66 },
  links: { marginTop: 18, gap: 10 },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    borderRadius: 22,
    backgroundColor: C.white,
  },
  pressed: { backgroundColor: C.pale, transform: [{ scale: 0.98 }] },
  badge: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.blue,
  },
});
