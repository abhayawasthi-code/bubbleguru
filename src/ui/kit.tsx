import React, { ReactNode, useEffect, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextProps,
  Vibration,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { IconName, ICONS } from './icons';
import { C, F } from './theme';

export const buzz = (ms = 8) => Vibration.vibrate(ms);

export function Icon({ name, size = 18, color = C.white }: { name: IconName; size?: number; color?: string }) {
  const [w, h, d] = ICONS[name];
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${w} ${h}`}>
      <Path d={d} fill={color} />
    </Svg>
  );
}

export function T({
  size = 16,
  color = C.ink,
  medium,
  center,
  style,
  ...rest
}: TextProps & { size?: number; color?: string; medium?: boolean; center?: boolean }) {
  return (
    <Text
      maxFontSizeMultiplier={1.3}
      {...rest}
      style={[
        { fontFamily: medium ? F.medium : F.bold, fontSize: size, color },
        center && styles.center,
        style,
      ]}
    />
  );
}

const TONES = {
  sun: [C.sun, C.sunDark, C.navy],
  blue: [C.blue, C.navy, C.white],
  red: [C.red, C.redDark, C.white],
  green: [C.green, C.greenDark, C.white],
  white: [C.white, C.mist, C.navy],
} as const;

/** A chunky key: the face sinks onto its lip while pressed. */
export function Button({
  label,
  icon,
  tone = 'blue',
  big,
  small,
  disabled,
  onPress,
  style,
}: {
  label: string;
  icon?: IconName;
  tone?: keyof typeof TONES;
  big?: boolean;
  small?: boolean;
  disabled?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const [y] = useState(() => new Animated.Value(0));
  const [face, lip, ink] = TONES[tone];
  const move = (toValue: number) =>
    Animated.spring(y, { toValue, speed: 60, bounciness: toValue ? 0 : 14, useNativeDriver: true }).start();
  const size = big ? 24 : small ? 14 : 17;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPressIn={() => {
        move(5);
        buzz();
      }}
      onPressOut={() => move(0)}
      onPress={onPress}
      style={[styles.lip, { backgroundColor: lip }, disabled && styles.disabled, style]}
    >
      <Animated.View
        style={[
          styles.face,
          { backgroundColor: face, transform: [{ translateY: y }] },
          big && styles.faceBig,
          small && styles.faceSmall,
        ]}
      >
        {icon && <Icon name={icon} size={size - 1} color={ink} />}
        <T size={size} color={ink}>
          {label}
        </T>
      </Animated.View>
    </Pressable>
  );
}

export function RoundButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() => {
        buzz();
        onPress();
      }}
      style={({ pressed }) => [styles.round, pressed && styles.roundPressed]}
    >
      <Icon name={icon} size={16} />
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Springs its content into place, optionally after a delay. */
export function Rise({
  children,
  delay = 0,
  from = 40,
  style,
}: {
  children: ReactNode;
  delay?: number;
  from?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.spring(v, { toValue: 1, delay, speed: 9, bounciness: 9, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [v, delay]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v.interpolate({ inputRange: [0, 0.6], outputRange: [0, 1], extrapolate: 'clamp' }),
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function Popup({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.scrim}>
        <Rise from={120} style={styles.popup}>
          <Card style={styles.popupCard}>{children}</Card>
        </Rise>
      </View>
    </Modal>
  );
}

/** Pass `defaultValue`, not `value`: writing text back while someone types fast scrambles it. */
export function Field({ label, style, ...input }: Omit<TextInputProps, 'value'> & { label: string }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={styles.field}>
      <T size={14} color={C.navy}>
        {label}
      </T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#6B7FA6"
        {...input}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={[styles.input, focus && styles.inputFocus, style]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  lip: { borderRadius: 20, paddingBottom: 5 },
  disabled: { opacity: 0.5 },
  face: {
    minHeight: 48,
    borderRadius: 20,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  faceBig: { minHeight: 64 },
  faceSmall: { minHeight: 40, paddingHorizontal: 14, borderRadius: 16 },
  round: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  roundPressed: { backgroundColor: 'rgba(255,255,255,0.34)' },
  card: { backgroundColor: C.white, borderRadius: 24, padding: 18 },
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(4,16,42,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  popup: { width: '100%', maxWidth: 340 },
  popupCard: { gap: 12, padding: 24 },
  field: { gap: 6 },
  input: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: C.mist,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: F.medium,
    fontSize: 16,
    color: C.ink,
    backgroundColor: '#F7FAFF',
  },
  inputFocus: { borderColor: C.blue },
});
