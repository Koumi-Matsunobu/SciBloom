import AsyncStorage from '@react-native-async-storage/async-storage';

export type RefreshMode = 'manual' | '15min' | '30min' | '1hour';
export type AutoInterval = 'none' | '15min' | '30min' | '1hour';

export const REFRESH_OPTIONS: { label: string; value: RefreshMode; intervalMs: number | null }[] = [
  { label: '手動のみ', value: 'manual', intervalMs: null },
  { label: '15分ごと', value: '15min', intervalMs: 15 * 60 * 1000 },
  { label: '30分ごと', value: '30min', intervalMs: 30 * 60 * 1000 },
  { label: '1時間ごと', value: '1hour', intervalMs: 60 * 60 * 1000 },
];

export const AUTO_INTERVAL_OPTIONS: { label: string; value: AutoInterval; intervalMs: number | null }[] = [
  { label: 'なし', value: 'none', intervalMs: null },
  { label: '15分ごと', value: '15min', intervalMs: 15 * 60 * 1000 },
  { label: '30分ごと', value: '30min', intervalMs: 30 * 60 * 1000 },
  { label: '1時間ごと', value: '1hour', intervalMs: 60 * 60 * 1000 },
];

const MODE_KEY = 'refresh_mode';
const INTERVAL_KEY = 'auto_interval';
const DEEPL_KEY = 'deepl_api_key';

export async function getRefreshMode(): Promise<RefreshMode> {
  const val = await AsyncStorage.getItem(MODE_KEY);
  return (val as RefreshMode) ?? 'manual';
}

export async function setRefreshMode(mode: RefreshMode): Promise<void> {
  await AsyncStorage.setItem(MODE_KEY, mode);
}

export async function getAutoInterval(): Promise<AutoInterval> {
  const val = await AsyncStorage.getItem(INTERVAL_KEY);
  return (val as AutoInterval) ?? 'none';
}

export async function setAutoInterval(interval: AutoInterval): Promise<void> {
  await AsyncStorage.setItem(INTERVAL_KEY, interval);
}

export async function getDeepLApiKey(): Promise<string> {
  return (await AsyncStorage.getItem(DEEPL_KEY)) ?? '';
}

export async function setDeepLApiKey(key: string): Promise<void> {
  await AsyncStorage.setItem(DEEPL_KEY, key.trim());
}
