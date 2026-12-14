import axios from 'axios';
import { Platform } from 'react-native';
import { getDeepLApiKey } from './settings';
import {
  getCachedTranslations, setCachedTranslations,
  getSupabaseCachedTranslations, setSupabaseCachedTranslations,
} from './translationCache';

const MYMEMORY_URL = 'https://api.mymemory.translated.net/get';
const DEEPL_URL = 'https://api-free.deepl.com/v2/translate';

async function translateWithDeepL(texts: string[], apiKey: string): Promise<string[]> {
  const res = await axios.post(
    DEEPL_URL,
    { text: texts, target_lang: 'JA' },
    { headers: { Authorization: `DeepL-Auth-Key ${apiKey}`, 'Content-Type': 'application/json' } }
  );
  return res.data.translations.map((t: { text: string }) => t.text);
}

async function translateOneMyMemory(text: string): Promise<string> {
  if (!text.trim()) return text;
  const res = await axios.get(MYMEMORY_URL, {
    params: { q: text, langpair: 'en|ja' },
    timeout: 8000,
  });
  if (res.data?.quotaFinished) return text;
  const translated = res.data?.responseData?.translatedText;
  // eslint-disable-next-line eqeqeq
  return translated && res.data.responseStatus == 200 ? translated : text;
}

async function translateWithMyMemory(texts: string[]): Promise<string[]> {
  const results: string[] = new Array(texts.length);
  const LIMIT = 10;
  for (let i = 0; i < texts.length; i += LIMIT) {
    const batch = texts.slice(i, i + LIMIT);
    const settled = await Promise.allSettled(batch.map(t => translateOneMyMemory(t)));
    settled.forEach((r, j) => {
      results[i + j] = r.status === 'fulfilled' ? r.value : texts[i + j];
    });
  }
  return results;
}

function isJapanese(text: string): boolean {
  return /[\u3040-\u30FF\u4E00-\u9FFF]/.test(text);
}

export async function translateToJapanese(texts: string[]): Promise<string[]> {
  if (texts.every(t => !t)) return texts;

  const result: (string | null)[] = texts.map((t) => isJapanese(t) ? t : null);
  if (result.every(v => v !== null)) return result as string[];

  // レイヤー1: ローカルキャッシュ
  const local = await getCachedTranslations(texts).catch(() => texts.map(() => null));
  local.forEach((val, i) => { if (val && !isJapanese(texts[i])) result[i] = val; });

  const missAfterLocal = texts.map((_, i) => i).filter(i => result[i] === null);
  if (missAfterLocal.length === 0) return result as string[];

  // レイヤー2: Supabase共有キャッシュ
  const missTexts = missAfterLocal.map(i => texts[i]);
  const supabase = await getSupabaseCachedTranslations(missTexts).catch(() => missTexts.map(() => null));
  const supabaseHits: { original: string; translated: string }[] = [];
  const needApi: number[] = []; // missAfterLocal内のインデックス

  supabase.forEach((val, j) => {
    if (val) {
      result[missAfterLocal[j]] = val;
      supabaseHits.push({ original: missTexts[j], translated: val });
    } else {
      needApi.push(j);
    }
  });

  if (supabaseHits.length > 0) {
    setCachedTranslations(supabaseHits).catch(() => {});
  }

  if (needApi.length === 0) return result as string[];

  // レイヤー3: DeepL / MyMemory API
  const apiTexts = needApi.map(j => missTexts[j]);
  const userKey = await getDeepLApiKey();
  const envKey = process.env.EXPO_PUBLIC_DEEPL_API_KEY ?? '';
  const apiKey = userKey || envKey;
  // Web は DeepL が CORS ブロックされるため MyMemory にフォールバック
  const apiResult = (apiKey && Platform.OS !== 'web')
    ? await translateWithDeepL(apiTexts, apiKey)
    : await translateWithMyMemory(apiTexts);

  const apiPairs = needApi.map((j, k) => ({
    original: missTexts[j],
    translated: apiResult[k],
  }));

  needApi.forEach((j, k) => { result[missAfterLocal[j]] = apiResult[k]; });

  // ローカル + Supabase 両方に非同期で保存
  Promise.all([
    setCachedTranslations(apiPairs),
    setSupabaseCachedTranslations(apiPairs),
  ]).catch(() => {});

  return result as string[];
}
