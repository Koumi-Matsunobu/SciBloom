import axios from 'axios';
import { Platform } from 'react-native';
import type { FeedArticle } from './pubmed';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const ANON_KEY     = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
const BASE_URL     = Platform.OS === 'web'
  ? `${SUPABASE_URL}/functions/v1/cinii-proxy`
  : 'https://cir.nii.ac.jp/opensearch/all';

// 幅広い分野を均等にカバーするクエリセット
const DEFAULT_QUERIES = [
  '医学', '工学', '情報科学', '化学', '生物学',
  '数学', '物理学', '薬学', '農学', '心理学',
];

function mapSubjectToCategory(subjects: string[]): string {
  const joined = subjects.join(' ').toLowerCase();
  if (joined.includes('医') || joined.includes('歯') || joined.includes('薬') || joined.includes('看護')) return '医学・歯学';
  if (joined.includes('数学') || joined.includes('math')) return '数学';
  if (joined.includes('情報') || joined.includes('computer') || joined.includes('ai') || joined.includes('人工知能')) return 'コンピュータサイエンス';
  if (joined.includes('化学') || joined.includes('chem')) return '化学';
  if (joined.includes('生物') || joined.includes('bio') || joined.includes('遺伝')) return '定量的生物学';
  if (joined.includes('経済') || joined.includes('financ')) return '経済学';
  if (joined.includes('統計') || joined.includes('statist')) return '統計学';
  if (joined.includes('電気') || joined.includes('電子') || joined.includes('通信') || joined.includes('system')) return '電気工学・システム科学';
  if (joined.includes('工学') || joined.includes('機械') || joined.includes('材料')) return '電気工学・システム科学';
  return '物理学';
}

function extractString(val: unknown): string {
  if (typeof val === 'string') return val;
  if (Array.isArray(val)) return val.filter(v => typeof v === 'string').join(', ');
  if (val && typeof val === 'object') {
    const o = val as Record<string, unknown>;
    if (typeof o['@value'] === 'string') return o['@value'];
    if (typeof o['#text'] === 'string') return o['#text'];
  }
  return '';
}

function extractAuthors(creators: unknown): string {
  if (!creators) return '不明';
  const list = Array.isArray(creators) ? creators : [creators];
  const names = list.slice(0, 2).map(c => extractString(c)).filter(Boolean);
  const suffix = list.length > 2 ? ' et al.' : '';
  return names.join(', ') + suffix || '不明';
}

export async function fetchCiNiiArticles(page = 0, count = 10, searchQuery?: string): Promise<FeedArticle[]> {
  const query = searchQuery ?? DEFAULT_QUERIES[page % DEFAULT_QUERIES.length];
  const start = searchQuery ? page * count + 1 : Math.floor(page / DEFAULT_QUERIES.length) * count + 1;

  const res = await axios.get(BASE_URL, {
    params: {
      q: query,
      format: 'json',
      count,
      start,
      sortorder: 1, // 新着順
    },
    timeout: 20000,
    headers: Platform.OS === 'web'
      ? { Authorization: `Bearer ${ANON_KEY}` }
      : { 'User-Agent': 'SciBloom/1.0 (mailto:koumi.mf@gmail.com)' },
  });

  const items: Record<string, unknown>[] = (res.data?.['items'] as Record<string, unknown>[]) ?? [];

  return items.map(item => {
    const id = extractString(item['@id']).replace('https://cir.nii.ac.jp/crid/', '') || Math.random().toString(36);
    const title = extractString(item['dc:title'] ?? item['title'] ?? '');
    const abstract = extractString(item['dc:description'] ?? item['description'] ?? '');
    const author = extractAuthors(item['dc:creator'] ?? item['creator']);
    const dateRaw = extractString(item['prism:publicationDate'] ?? item['dc:date'] ?? item['date'] ?? '');
    const subjects = Array.isArray(item['dc:subject']) ? (item['dc:subject'] as unknown[]).map(s => extractString(s)) : [];
    const category = mapSubjectToCategory(subjects.length > 0 ? subjects : [title]);

    return {
      arxivId: `cinii-${id}`,
      originalTitle: title,
      summary: abstract,
      author,
      categories: [category],
      published: dateRaw || new Date().toISOString(),
      source: 'CiNii Research',
    };
  }).filter(a => a.originalTitle.length > 0);
}
