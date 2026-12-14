import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'seen_article_ids_v1';
const MAX = 500;

let memSet: Set<string> | null = null;

async function load(): Promise<Set<string>> {
  if (memSet) return memSet;
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  memSet = new Set(raw ? JSON.parse(raw) : []);
  return memSet!;
}

export async function getSeenIds(): Promise<Set<string>> {
  return load();
}

export async function markAsSeen(ids: string[]): Promise<void> {
  const set = await load();
  ids.forEach(id => set.add(id));
  // 上限を超えたら古いものを削除
  if (set.size > MAX) {
    const arr = Array.from(set);
    memSet = new Set(arr.slice(arr.length - MAX));
  }
  await AsyncStorage.setItem(KEY, JSON.stringify(Array.from(memSet ?? set))).catch(() => {});
}

export async function clearSeenIds(): Promise<void> {
  memSet = new Set();
  await AsyncStorage.removeItem(KEY).catch(() => {});
}
