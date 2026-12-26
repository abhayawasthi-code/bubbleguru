import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { usePlayer } from '../data/PlayerContext';
import { useNav } from '../navigation';
import { Button, Card, Popup, T } from '../ui/kit';
import { Layout } from '../ui/Layout';
import { C } from '../ui/theme';

export function ResetData() {
  const { reset } = usePlayer();
  const { navigate } = useNav();
  const [asking, setAsking] = useState(false);
  return (
    <Layout title="Delete my data" back>
      <Card style={styles.card}>
        <T medium style={styles.text}>
          This erases your name, best score, levels and today's runs from this phone. It cannot be undone.
        </T>
        <Button tone="red" icon="trash" label="Delete my data" onPress={() => setAsking(true)} />
      </Card>
      <Popup visible={asking} onClose={() => setAsking(false)}>
        <T size={22} center color={C.navy}>
          Delete everything?
        </T>
        <Button
          tone="red"
          label="Delete my data"
          onPress={() => {
            setAsking(false);
            reset();
            navigate('welcome');
          }}
        />
        <Button tone="white" label="Keep it" onPress={() => setAsking(false)} />
      </Popup>
    </Layout>
  );
}

const styles = StyleSheet.create({ card: { gap: 18 }, text: { lineHeight: 24 } });
