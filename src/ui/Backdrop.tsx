import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, Circle, Rect, Stop } from 'react-native-svg';

/** Deep-water gradient with a few soap bubbles drifting up. */
export function Backdrop({ still }: { still?: boolean }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#2E8BEA" />
            <Stop offset="0.5" stopColor="#1258AE" />
            <Stop offset="1" stopColor="#08214F" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#sea)" />
      </Svg>
      {!still && SOAP.map((s, i) => <Soap key={i} {...s} />)}
    </View>
  );
}

const SOAP = [
  { x: 0.08, size: 54, time: 17000, start: 0.1 },
  { x: 0.82, size: 84, time: 23000, start: 0.45 },
  { x: 0.55, size: 30, time: 13000, start: 0.7 },
  { x: 0.3, size: 22, time: 11000, start: 0.3 },
  { x: 0.68, size: 44, time: 19000, start: 0.9 },
];

function Soap({ x, size, time, start }: (typeof SOAP)[number]) {
  const { width, height } = useWindowDimensions();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(v, { toValue: 1, duration: time, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [v, time]);

  // start part-way up; the jump back to the bottom happens off screen
  const y = (k: number) => height - k * (height + size);
  return (
    <Animated.View
      style={[
        styles.soap,
        {
          left: x * width,
          transform: [
            {
              translateY: v.interpolate({
                inputRange: [0, 1 - start, 1 - start + 0.0001, 1],
                outputRange: [y(start), y(1), y(0), y(start)],
              }),
            },
            {
              translateX: v.interpolate({
                inputRange: [0, 0.25, 0.5, 0.75, 1],
                outputRange: [0, 14, 0, -14, 0],
              }),
            },
          ],
        },
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx="50" cy="50" r="47" fill="#FFFFFF" fillOpacity="0.07" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="3" />
        <Ellipse cx="34" cy="28" rx="13" ry="7" fill="#FFFFFF" fillOpacity="0.5" transform="rotate(-35 34 28)" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ soap: { position: 'absolute', top: 0 } });
