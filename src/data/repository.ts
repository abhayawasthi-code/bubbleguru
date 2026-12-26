import AsyncStorage from '@react-native-async-storage/async-storage';
import { newPlayer, Player } from './player';

/**
 * The only place that knows where player data lives.
 *
 * To move to Firebase, write another object of this type (for example with
 * anonymous auth + a `players/{uid}` Firestore document) and export it as
 * `repository`. No screen has to change.
 */
export type PlayerRepository = {
  load(): Promise<Player>;
  save(player: Player): Promise<void>;
  clear(): Promise<void>;
};

const KEY = 'player.v1';

const localRepository: PlayerRepository = {
  async load() {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? { ...newPlayer(), ...JSON.parse(raw) } : newPlayer();
  },
  save: player => AsyncStorage.setItem(KEY, JSON.stringify(player)),
  clear: () => AsyncStorage.removeItem(KEY),
};

export const repository: PlayerRepository = localRepository;
