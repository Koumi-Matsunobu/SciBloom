import axios from 'axios';
import type { FeedArticle } from './pubmed';

export async function fetchBioRxivArticles(page = 0, count = 8, searchQuery?: string): Promise<FeedArticle[]> {
  const today = new Date();
  const from = new Date(today);
  from.setDate(from.getDate() - (searchQuery ? 60 : 7)); // 検索時は直近60日に拡大

  const fmt = (d: Date) => d.toISOString().split('T')[0];
  const url = `https://api.biorxiv.org/details/biorxiv/${fmt(from)}/${fmt(today)}/${page * count}`;

  const res = await axios.get(url, { timeout: 15000 });
  let collection: Record<string, string>[] = res.data?.collection ?? [];

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    collection = collection.filter(item =>
      (item.title ?? '').toLowerCase().includes(q) ||
      (item.abstract ?? '').toLowerCase().includes(q) ||
      (item.category ?? '').toLowerCase().includes(q)
    );
  }

  return collection.slice(0, count).map(item => {
    const cat = item.category?.toLowerCase() ?? '';
    const categories = cat.includes('neuro') ? ['医学・歯学', '定量的生物学']
      : cat.includes('bio') || cat.includes('genetics') ? ['定量的生物学']
      : ['定量的生物学'];

    return {
      arxivId: `biorxiv-${item.doi?.replace(/\//g, '-') ?? Math.random().toString(36)}`,
      originalTitle: item.title ?? '',
      summary: item.abstract ?? '',
      author: item.authors ?? '不明',
      categories,
      published: item.date ?? new Date().toISOString(),
      source: 'bioRxiv',
    };
  }).filter(a => a.originalTitle.length > 0);
}
