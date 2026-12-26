import React from 'react';
import { StyleSheet, View } from 'react-native';
import { usePlayer } from '../data/PlayerContext';
import { todaysRuns } from '../data/player';
import { useNav } from '../navigation';
import { Button, Card, Rise, T } from '../ui/kit';
import { Layout } from '../ui/Layout';
import { C } from '../ui/theme';

const MEDALS = [C.sun, '#C3CEDB', '#F0A35E'];

export function Tournament() {
  const { navigate } = useNav();
  const { player } = usePlayer();
  const runs = todaysRuns(player);
  return (
    <Layout title="Today">
      <Card style={styles.list}>
        <T size={18} color={C.navy}>
          Your best runs today
        </T>
        {runs.length === 0 && (
          <T medium color="#4A5F8A">
            No runs yet. Finish a game and it shows up here.
          </T>
        )}
        {runs.map((run, i) => (
          <Rise key={`${run.at}`} delay={i * 60} from={20} style={styles.run}>
            <View style={[styles.rank, { backgroundColor: MEDALS[i] ?? C.pale }]}>
              <T size={15} color={C.navy}>
                {i + 1}
              </T>
            </View>
            <T size={18} style={styles.fill}>
              {run.score.toLocaleString()}
            </T>
            <T size={14} medium color="#4A5F8A">
              {new Date(run.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </T>
          </Rise>
        ))}
      </Card>
      <Button big tone="sun" icon="play" label="Play" onPress={() => navigate('game')} style={styles.play} />
    </Layout>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { gap: 12 },
  run: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rank: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  play: { marginTop: 16 },
});
