import React, { useEffect, useRef, useState } from 'react';
import { GestureResponderEvent, LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { Canvas, Picture, useFont } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePlayer } from '../data/PlayerContext';
import { openLevel, Reward } from '../data/player';
import { drawGame, emptyPicture } from '../game/draw';
import { Engine, LEVEL_COUNT, Status, W } from '../game/engine';
import { FixedStep } from '../game/physics';
import { useFrameLoop } from '../game/useFrameLoop';
import { useNav } from '../navigation';
import { Bubble } from '../ui/Bubble';
import { Button, buzz, Popup, RoundButton, T } from '../ui/kit';
import { C } from '../ui/theme';

const MIN_H = 500;
const BUZZ = { light: 6, pop: 16, bomb: 45 };

export function Game() {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    // the board keeps its first size; later layout changes must not end a run
    setSize(s => s ?? { width, height });
  };
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.fill, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.fill} onLayout={onLayout}>
        {size && <Board {...size} />}
      </View>
    </View>
  );
}

const HUD = 56;

function Board({ width, height: full }: { width: number; height: number }) {
  const height = full - HUD;
  const { back, navigate, level: picked } = useNav();
  const { player, submitScore, clearLevel } = usePlayer();
  const font = useFont(require('../../assets/fonts/Fredoka-Bold.ttf'), 30);

  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(() => picked ?? openLevel(player));
  const [status, setStatus] = useState<Status>('playing');
  const [hint, setHint] = useState(true);
  const [reward, setReward] = useState<Reward | null>(null);

  const scale = Math.min(width / W, height / MIN_H);
  const left = (width - W * scale) / 2;

  // the run counts once, whether it ends by losing, restarting or leaving
  const saved = useRef(false);
  const save = (final: number) => {
    // the win counts even if the player leaves before the popup shows
    if (game.status === 'cleared') clearLevel(game.level);
    if (saved.current || final === 0) return null;
    saved.current = true;
    return submitScore(final);
  };

  const onStatus = useRef((_: Status) => {});
  const [game] = useState(
    () =>
      new Engine(
        height / scale,
        {
          onScore: setScore,
          onStatus: s => onStatus.current(s),
          onImpact: kind => buzz(BUZZ[kind]),
        },
        Math.random,
        level,
      ),
  );
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
    onStatus.current = next => {
      if (next === 'lost') setReward(save(game.score));
      else if (next === 'cleared') clearLevel(game.level);
      setStatus(next);
    };
  });
  useEffect(
    () => () => {
      saveRef.current(game.score);
    },
    [game],
  );

  const [clock] = useState(() => new FixedStep(1 / 120));
  const [first] = useState(emptyPicture);
  const picture = useSharedValue(first);
  useFrameLoop(elapsed => {
    clock.advance(elapsed, dt => game.step(dt));
    picture.value = drawGame(game, width, height, scale, left, font);
  });

  const restart = () => {
    save(game.score);
    saved.current = false;
    game.restart();
    setReward(null);
    setStatus('playing');
  };
  const nextLevel = () => {
    game.nextLevel();
    setLevel(game.level);
    setStatus('playing');
  };

  /* drag to aim, lift to shoot, tap the launcher to swap */
  const swapping = useRef(false);
  const aim = (e: GestureResponderEvent) => {
    const x = (e.nativeEvent.locationX - left) / scale;
    const y = e.nativeEvent.locationY / scale;
    if (y < game.shooterY - 24) {
      game.aiming = true;
      game.aimAt(x, y);
    } else {
      game.aiming = false; // pulling back to the launcher cancels the shot
    }
    return { x, y };
  };

  return (
    <View style={styles.fill}>
      <View style={styles.hud}>
        <RoundButton icon="back" label="Leave game" onPress={back} />
        <View style={styles.fill}>
          <T size={13} medium color={C.pale}>
            Level {level}
          </T>
          <T size={26} color={C.white} style={styles.score} accessibilityLabel={`Score ${score}`}>
            {score.toLocaleString()}
          </T>
        </View>
        <View style={styles.best}>
          <T size={13} medium color={C.pale}>
            Best
          </T>
          <T size={17} color={C.sun}>
            {Math.max(player.bestScore, score).toLocaleString()}
          </T>
        </View>
        <RoundButton icon="redo" label="Restart" onPress={restart} />
      </View>

      <View
        style={styles.board}
        accessible
        accessibilityLabel={`Game board. Drag to aim and lift to shoot. A new row drops every ${game.rules.shotsPerRow} shots.`}
        onStartShouldSetResponder={() => true}
        onResponderGrant={e => {
          const { x, y } = aim(e);
          setHint(false);
          swapping.current = y > game.shooterY - 24 && x > W / 2 - 34;
        }}
        onResponderMove={aim}
        onResponderRelease={e => {
          aim(e);
          if (game.aiming) game.shoot();
          else if (swapping.current) {
            game.swap();
            buzz();
          }
          game.aiming = false;
        }}
        onResponderTerminate={() => {
          game.aiming = false;
        }}
      >
        <View style={styles.fill} pointerEvents="none">
          <Canvas style={styles.fill}>
            <Picture picture={picture} />
          </Canvas>
        </View>
        {hint && (
          <T size={15} medium center color={C.white} style={styles.hint} pointerEvents="none">
            Drag to aim, lift to shoot.{'\n'}Tap the ball to swap it.
          </T>
        )}
      </View>

      <Popup visible={status !== 'playing'} onClose={() => navigate('levels')}>
        <View style={styles.medal}>
          <Bubble color={status === 'cleared' ? 2 : 1} size={64} />
        </View>
        <T size={26} center color={C.navy}>
          {status === 'cleared' ? `Level ${level} clear!` : 'Game over'}
        </T>
        <T size={40} center color={C.blue}>
          {score.toLocaleString()}
        </T>
        {(reward?.newBest || status === 'cleared') && (
          <T size={16} center medium>
            {status === 'lost'
              ? 'New best score!'
              : level < LEVEL_COUNT
              ? `Level ${level + 1} is open`
              : 'You finished every level!'}
          </T>
        )}
        {status === 'cleared' && level < LEVEL_COUNT ? (
          <Button tone="sun" label="Next level" onPress={nextLevel} />
        ) : (
          <Button tone="sun" icon="redo" label="Play again" onPress={restart} />
        )}
        <Button tone="white" label="All levels" onPress={() => navigate('levels')} />
      </Popup>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hud: { height: HUD, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14 },
  score: { lineHeight: 30, fontVariant: ['tabular-nums'] },
  best: { alignItems: 'flex-end' },
  board: { flex: 1, overflow: 'hidden', backgroundColor: 'rgba(8,33,79,0.35)' },
  hint: { position: 'absolute', left: 0, right: 0, top: '56%' },
  medal: { alignItems: 'center' },
});
