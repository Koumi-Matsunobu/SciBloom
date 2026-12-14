import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

const CACHE_KEY = 'translation_cache_v1';
const MAX_ENTRIES = 2000;

type CacheMap = Record<string, string>;

let memoryCache: CacheMap | null = null;

// ── レイヤー1: メモリ + AsyncStorage（デバイスローカル）──

async function loadCache(): Promise<CacheMap> {
  if (memoryCache) return memoryCache;
  const raw = await AsyncStorage.getItem(CACHE_KEY).catch(() => null);
  memoryCache = raw ? JSON.parse(raw) : {};
  return memoryCache!;
}

async function saveLocalCache(cache: CacheMap): Promise<void> {
  const keys = Object.keys(cache);
  if (keys.length > MAX_ENTRIES) {
    const trimmed: CacheMap = {};
    keys.slice(-MAX_ENTRIES).forEach(k => { trimmed[k] = cache[k]; });
    memoryCache = trimmed;
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(trimmed)).catch(() => {});
    return;
  }
  memoryCache = cache;
  await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(cache)).catch(() => {});
}

export async function getCachedTranslations(texts: string[]): Promise<(string | null)[]> {
  const cache = await loadCache();
  return texts.map(t => cache[t] ?? null);
}

export async function setCachedTranslations(pairs: { original: string; translated: string }[]): Promise<void> {
  const cache = await loadCache();
  pairs.forEach(({ original, translated }) => {
    if (original !== translated) cache[original] = translated;
  });
  await saveLocalCache(cache);
}

// ── レイヤー2: Supabase（全ユーザー共有）──

export async function getSupabaseCachedTranslations(texts: string[]): Promise<(string | null)[]> {
  if (texts.length === 0) return [];
  const { data } = await supabase
    .from('title_translations')
    .select('original_text, translated_text')
    .in('original_text', texts)
    .catch(() => ({ data: null }));

  const map = new Map((data ?? []).map((r: { original_text: string; translated_text: string }) =>
    [r.original_text, r.translated_text]
  ));
  return texts.map(t => map.get(t) ?? null);
}

export async function setSupabaseCachedTranslations(pairs: { original: string; translated: string }[]): Promise<void> {
  if (pairs.length === 0) return;
  await supabase
    .from('title_translations')
    .upsert(
      pairs.map(p => ({ original_text: p.original, translated_text: p.translated })),
      { onConflict: 'original_text', ignoreDuplicates: true }
    )
    .catch(() => {});
}

export async function clearTranslationCache(): Promise<void> {
  memoryCache = {};
  await AsyncStorage.removeItem(CACHE_KEY).catch(() => {});
}
