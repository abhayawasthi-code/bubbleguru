import React, { ReactNode, useEffect, useState } from 'react';
import { Animated, Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openPage } from '../links';
import { Route, useNav } from '../navigation';
import { IconName } from './icons';
import { buzz, Icon, Rise, RoundButton, T } from './kit';
import { C } from './theme';

type Item = { to: Route; label: string; icon: IconName };
type MenuItem = Omit<Item, 'to'> & { to: Route | 'privacy' | 'terms' };

const Logo = () => (
  <View style={styles.fill}>
    <Image source={require('../../assets/images/logo.png')} style={styles.logo} accessibilityLabel="Bubblixy" />
  </View>
);

const TABS: Item[] = [
  { to: 'home', label: 'Home', icon: 'home' },
  { to: 'levels', label: 'Levels', icon: 'star' },
  { to: 'game', label: 'Play', icon: 'play' },
  { to: 'tournament', label: 'Today', icon: 'chart' },
  { to: 'profile', label: 'Profile', icon: 'user' },
];

const MENU: MenuItem[] = [
  { to: 'home', label: 'Home', icon: 'home' },
  { to: 'game', label: 'Play game', icon: 'gamepad' },
  { to: 'levels', label: 'Levels', icon: 'star' },
  { to: 'tournament', label: 'Today', icon: 'chart' },
  { to: 'profile', label: 'Profile', icon: 'user' },
  { to: 'privacy', label: 'Privacy policy', icon: 'shield' },
  { to: 'terms', label: 'Terms & conditions', icon: 'doc' },
  { to: 'reset', label: 'Delete my data', icon: 'trash' },
];

export function Layout({ title, back, children }: { title?: string; back?: boolean; children: ReactNode }) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const [menu, setMenu] = useState(false);
  return (
    <View style={styles.fill}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        {back && <RoundButton icon="back" label="Back" onPress={nav.back} />}
        {title ? (
          <T size={20} color={C.white} numberOfLines={1} style={styles.fill} accessibilityRole="header">
            {title}
          </T>
        ) : (
          <Logo />
        )}
        <RoundButton icon="menu" label="Open menu" onPress={() => setMenu(true)} />
      </View>

      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Rise>{children}</Rise>
      </ScrollView>

      <View style={[styles.tabs, { paddingBottom: insets.bottom + 6 }]}>
        {TABS.map(tab => (
          <Tab key={tab.to} {...tab} active={nav.route === tab.to} onPress={() => nav.navigate(tab.to)} />
        ))}
      </View>
      <Menu visible={menu} onClose={() => setMenu(false)} />
    </View>
  );
}

function Tab({ label, icon, active, to, onPress }: Item & { active: boolean; onPress: () => void }) {
  const play = to === 'game';
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={() => {
        buzz();
        onPress();
      }}
      style={styles.tab}
    >
      <View style={[styles.tabIcon, active && styles.tabActive, play && styles.tabPlay]}>
        <Icon name={icon} size={play ? 22 : 19} color={play ? C.navy : active ? C.white : C.mist} />
      </View>
      <T size={12} medium={!active} color={active ? C.white : C.mist}>
        {label}
      </T>
    </Pressable>
  );
}

function Menu({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const [x] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!visible) return;
    x.setValue(1);
    Animated.spring(x, { toValue: 0, speed: 16, bounciness: 3, useNativeDriver: true }).start();
  }, [visible, x]);
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.scrim} accessibilityLabel="Close menu" onPress={onClose} />
      <Animated.View
        style={[
          styles.drawer,
          {
            paddingTop: insets.top + 12,
            paddingBottom: insets.bottom + 12,
            transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 320] }) }],
          },
        ]}
      >
        <View style={styles.drawerHead}>
          <Logo />
          <RoundButton icon="close" label="Close menu" onPress={onClose} />
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          {MENU.map(({ to, label, icon }) => {
            const active = nav.route === to;
            return (
              <Pressable
                key={to}
                accessibilityRole="menuitem"
                onPress={() => {
                  buzz();
                  onClose();
                  if (to === 'privacy' || to === 'terms') openPage(to);
                  else nav.navigate(to);
                }}
                style={({ pressed }) => [styles.item, (active || pressed) && styles.itemActive]}
              >
                <Icon name={icon} size={18} color={active ? C.sun : C.mist} />
                <T size={17} medium={!active} color={C.white}>
                  {label}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 10 },
  logo: { width: 44, height: 44 },
  content: { padding: 16, paddingBottom: 32, width: '100%', maxWidth: 560, alignSelf: 'center' },
  tabs: {
    flexDirection: 'row',
    paddingTop: 8,
    paddingHorizontal: 8,
    backgroundColor: C.deep,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  tab: { flex: 1, alignItems: 'center', gap: 2 },
  tabIcon: { width: 50, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tabActive: { backgroundColor: C.blue },
  tabPlay: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginTop: -28,
    backgroundColor: C.sun,
    borderWidth: 4,
    borderColor: C.deep,
  },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(4,16,42,0.6)' },
  drawer: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 290,
    paddingHorizontal: 14,
    backgroundColor: C.navy,
    borderTopLeftRadius: 28,
    borderBottomLeftRadius: 28,
  },
  drawerHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingBottom: 14 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 50, paddingHorizontal: 14, borderRadius: 16 },
  itemActive: { backgroundColor: 'rgba(255,255,255,0.12)' },
});
