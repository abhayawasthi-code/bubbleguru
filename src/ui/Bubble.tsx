import React from 'react';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { BUBBLES } from './theme';

/** Static twin of the in-game bubble, for menus. */
export function Bubble({ color, size }: { color: number; size: number }) {
  const id = `b${color}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id={id} cx="35%" cy="30%" r="75%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.45" />
          <Stop offset="0.45" stopColor={BUBBLES[color]} stopOpacity="0" />
          <Stop offset="1" stopColor="#000000" stopOpacity="0.4" />
        </RadialGradient>
      </Defs>
      <Circle cx="50" cy="50" r="50" fill={BUBBLES[color]} />
      <Circle cx="50" cy="50" r="50" fill={`url(#${id})`} />
      <Ellipse cx="32" cy="24" rx="17" ry="9" fill="#FFFFFF" fillOpacity="0.75" transform="rotate(-35 32 24)" />
    </Svg>
  );
}
