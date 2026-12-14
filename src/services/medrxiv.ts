import axios from 'axios';
import type { FeedArticle } from './pubmed';

export async function fetchMedRxivArticles(page = 0, count = 8, searchQuery?: string): Promise<FeedArticle[]> {
  const today = new Date();
  const from = new Date(today);
  from.setDate(from.getDate() - (searchQuery ? 60 : 7));
  const fmt = (d: Date) => d.toISOString().split('T')[0];
  const url = `https://api.biorxiv.org/details/medrxiv/${fmt(from)}/${fmt(today)}/${page * count}`;

  const res = await axios.get(url, { timeout: 15000 });
  let collection: Record<string, string>[] = res.data?.collection ?? [];

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    collection = collection.filter(item =>
      (item.title ?? '').toLowerCase().includes(q) ||
      (item.abstract ?? '').toLowerCase().includes(q)
    );
  }

  return collection.slice(0, count).map(item => ({
    arxivId: `medrxiv-${item.doi?.replace(/\//g, '-') ?? Math.random().toString(36)}`,
    originalTitle: item.title ?? '',
    summary: item.abstract ?? '',
    author: item.authors ?? '不明',
    categories: ['医学・歯学'],
    published: item.date ?? new Date().toISOString(),
    source: 'medRxiv',
  })).filter(a => a.originalTitle.length > 0);
}
