import axios from 'axios';
import { ARXIV_CATEGORY_MAP } from '../data/articles';
import type { FeedArticle } from './pubmed';

// OpenAlexの転置インデックスからアブストラクトを復元
function reconstructAbstract(inv: Record<string, number[]> | null): string {
  if (!inv) return '';
  const words: string[] = [];
  for (const [word, positions] of Object.entries(inv)) {
    for (const pos of positions) words[pos] = word;
  }
  return words.filter(Boolean).join(' ');
}

function mapTopic(topic: string): string {
  const t = topic.toLowerCase();
  if (t.includes('medic') || t.includes('health') || t.includes('clinic') || t.includes('disease')) return '医学・歯学';
  if (t.includes('math')) return '数学';
  if (t.includes('computer') || t.includes('machine learning') || t.includes('artificial')) return 'コンピュータサイエンス';
  if (t.includes('chemistry') || t.includes('chemical')) return '化学';
  if (t.includes('biology') || t.includes('gene') || t.includes('cell')) return '定量的生物学';
  if (t.includes('econom') || t.includes('financ')) return '経済学';
  if (t.includes('statistic')) return '統計学';
  if (t.includes('engineer') || t.includes('electric') || t.includes('system')) return '電気工学・システム科学';
  return '物理学';
}

export async function fetchOpenAlexArticles(page = 0, count = 12, searchQuery?: string): Promise<FeedArticle[]> {
  const res = await axios.get('https://api.openalex.org/works', {
    params: {
      filter: 'is_oa:true,has_abstract:true,type:article',
      ...(searchQuery ? { search: searchQuery } : { sort: 'publication_date:desc' }),
      per_page: count,
      page: page + 1,
      select: 'id,title,abstract_inverted_index,authorships,publication_date,topics',
    },
    timeout: 20000,
    headers: { 'User-Agent': 'SciBloom/1.0 (mailto:koumi.mf@gmail.com)' },
  });

  const works: Record<string, unknown>[] = res.data?.results ?? [];

  return works.map(w => {
    const authorships = (w.authorships as { author?: { display_name?: string } }[] | undefined) ?? [];
    const authors = authorships.slice(0, 2).map(a => a.author?.display_name ?? '').filter(Boolean).join(', ');
    const authorStr = authorships.length > 2 ? `${authors} et al.` : authors;

    const topics = (w.topics as { display_name?: string }[] | undefined) ?? [];
    const topicName = topics[0]?.display_name ?? '';
    const category = mapTopic(topicName);

    const abstract = reconstructAbstract(w.abstract_inverted_index as Record<string, number[]> | null);
    const id = (w.id as string | undefined)?.replace('https://openalex.org/', '') ?? Math.random().toString(36);

    return {
      arxivId: `openalex-${id}`,
      originalTitle: (w.title as string | undefined) ?? '',
      summary: abstract,
      author: authorStr || '不明',
      categories: [category],
      published: (w.publication_date as string | undefined) ?? new Date().toISOString(),
      source: 'OpenAlex',
    };
  }).filter(a => a.originalTitle.length > 0);
}
