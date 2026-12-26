import React from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PlayerProvider } from './src/data/PlayerContext';
import { NavigationProvider, Route, useNav } from './src/navigation';
import { Game } from './src/screens/Game';
import { Home } from './src/screens/Home';
import { Levels } from './src/screens/Levels';
import { Profile } from './src/screens/Profile';
import { ResetData } from './src/screens/ResetData';
import { Tournament } from './src/screens/Tournament';
import { Welcome } from './src/screens/Welcome';
import { Backdrop } from './src/ui/Backdrop';
import { C } from './src/ui/theme';

const SCREENS: Record<Route, () => React.JSX.Element> = {
  welcome: () => <Welcome />,
  home: () => <Home />,
  game: () => <Game />,
  tournament: () => <Tournament />,
  levels: () => <Levels />,
  profile: () => <Profile />,
  reset: () => <ResetData />,
};

function Screens() {
  const { route } = useNav();
  return (
    <>
      <Backdrop still={route === 'game' || route === 'welcome'} />
      <View key={route} style={styles.fill}>
        {SCREENS[route]()}
      </View>
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <View style={styles.root}>
        <PlayerProvider>
          <NavigationProvider>
            <Screens />
          </NavigationProvider>
        </PlayerProvider>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.deep },
  fill: { flex: 1 },
});
