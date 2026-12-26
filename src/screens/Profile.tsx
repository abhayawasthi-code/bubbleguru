import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePlayer } from '../data/PlayerContext';
import { Button, Card, Field, Icon, Popup, T } from '../ui/kit';
import { Layout } from '../ui/Layout';
import { C } from '../ui/theme';

export function Profile() {
  const { player, rename } = usePlayer();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const save = () => {
    if (!name.trim()) return;
    rename(name.trim());
    setEditing(false);
  };
  const stats = [
    ['Best score', player.bestScore],
    ['Games played', player.gamesPlayed],
    ['Levels cleared', player.cleared],
  ] as const;

  return (
    <Layout title="Profile">
      <View style={styles.head}>
        <View style={styles.avatar}>
          <Icon name="user" size={46} color={C.navy} />
        </View>
        <T size={28} center color={C.white} numberOfLines={1}>
          {player.name}
        </T>
        <Button
          small
          tone="white"
          icon="pen"
          label="Change name"
          onPress={() => {
            setName(player.name);
            setEditing(true);
          }}
        />
      </View>
      <Card style={styles.stats}>
        {stats.map(([label, value]) => (
          <View key={label} style={styles.stat}>
            <T size={16} medium>
              {label}
            </T>
            <T size={22} color={C.blue}>
              {value.toLocaleString()}
            </T>
          </View>
        ))}
      </Card>

      <Popup visible={editing} onClose={() => setEditing(false)}>
        <Field label="Your name" defaultValue={player.name} onChangeText={setName} maxLength={18} autoFocus onSubmitEditing={save} returnKeyType="done" />
        <Button label="Save" disabled={!name.trim()} onPress={save} />
        <Button tone="white" label="Cancel" onPress={() => setEditing(false)} />
      </Popup>
    </Layout>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: 10, paddingVertical: 20 },
  avatar: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: C.sun,
    borderWidth: 5,
    borderColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stats: { gap: 14 },
  stat: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
