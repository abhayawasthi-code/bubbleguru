import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { usePlayer } from '../data/PlayerContext';
import { openLevel } from '../data/player';
import { LEVEL_COUNT } from '../game/engine';
import { useNav } from '../navigation';
import { buzz, Icon, T } from '../ui/kit';
import { Layout } from '../ui/Layout';
import { C } from '../ui/theme';

const LEVELS = Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1);

export function Levels() {
  const { navigate } = useNav();
  const { player } = usePlayer();
  const open = openLevel(player);
  return (
    <Layout title="Levels">
      <T size={16} medium center color={C.pale} style={styles.note}>
        {player.cleared} of {LEVEL_COUNT} cleared. Win a level to open the next.
      </T>
      <View style={styles.grid}>
        {LEVELS.map(level => {
          const locked = level > open;
          const cleared = level <= player.cleared;
          return (
            <View key={level} style={styles.slot}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Level ${level}${locked ? ', locked' : cleared ? ', cleared' : ''}`}
                accessibilityState={{ disabled: locked }}
                disabled={locked}
                onPress={() => {
                  buzz();
                  navigate('game', level);
                }}
                style={({ pressed }) => [
                  styles.level,
                  cleared ? styles.cleared : locked ? styles.locked : styles.next,
                  pressed && styles.pressed,
                ]}
              >
                {locked ? (
                  <Icon name="lock" size={18} color={C.mist} />
                ) : (
                  <T size={22} color={cleared ? C.white : C.navy} maxFontSizeMultiplier={1}>
                    {level}
                  </T>
                )}
                {cleared && <Icon name="star" size={12} color={C.sun} />}
              </Pressable>
            </View>
          );
        })}
      </View>
    </Layout>
  );
}

const styles = StyleSheet.create({
  note: { marginBottom: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  slot: { width: '20%', padding: 5 },
  level: { aspectRatio: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  cleared: { backgroundColor: C.green },
  next: { backgroundColor: C.sun },
  locked: { backgroundColor: 'rgba(8,33,79,0.6)' },
  pressed: { transform: [{ scale: 0.94 }] },
});
