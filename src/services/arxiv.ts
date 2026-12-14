import axios from 'axios';
import { Platform } from 'react-native';
import { translateToJapanese } from './translate';
import { extractKeyword, fetchWikipediaImage } from './image';
import { CATEGORY_IMAGES, ARXIV_CATEGORY_MAP, pickCategoryImage } from '../data/articles';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const ANON_KEY     = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
const ARXIV_BASE   = Platform.OS === 'web'
  ? `${SUPABASE_URL}/functions/v1/arxiv-proxy`
  : 'https://export.arxiv.org/api/query';

export type ArxivArticle = {
  id: string;
  title: string;
  summary: string;
  body: string;
  author: string;
  categories: string[];
  source: string;
  year: number;
  imageUri: string;
};

// メインフィード用クエリ（幅広く取得）
const MAIN_QUERY = [
  'cat:physics', 'cat:math', 'cat:cs',
  'cat:q-bio', 'cat:q-fin', 'cat:stat',
  'cat:eess', 'cat:econ',
].join(' OR ');

// 医学・歯学＋化学の補完クエリ（少ないので専用で取得）
const SUPPLEMENT_QUERY = [
  'cat:q-bio.TO', 'cat:q-bio.PE', 'cat:q-bio.QM', 'cat:q-bio.OT',
  'cat:physics.chem-ph', 'cat:cond-mat.mtrl-sci',
].join(' OR ');

function detectCategories(allTerms: string[]): string[] {
  const found = new Set<string>();
  for (const term of allTerms) {
    if (ARXIV_CATEGORY_MAP[term]) { found.add(ARXIV_CATEGORY_MAP[term]); continue; }
    const prefix = term.split('.')[0];
    if (ARXIV_CATEGORY_MAP[prefix]) found.add(ARXIV_CATEGORY_MAP[prefix]);
  }
  return found.size > 0 ? Array.from(found) : ['物理学'];
}

function parseYear(dateStr: string): number {
  return new Date(dateStr).getFullYear();
}

function extractArxivId(entry: string): string {
  const match = entry.match(/<id>https?:\/\/arxiv\.org\/abs\/([^<]+)<\/id>/);
  return match ? match[1].trim() : '';
}

async function fetchAndParse(query: string, start: number, maxResults: number, retry = 2): Promise<ReturnType<typeof parseEntries>> {
  const params = `search_query=${encodeURIComponent(query)}&start=${start}&max_results=${maxResults}&sortBy=submittedDate&sortOrder=descending`;
  const url = `${ARXIV_BASE}?${params}`;
  const headers = Platform.OS === 'web' ? { Authorization: `Bearer ${ANON_KEY}` } : {};
  try {
    const response = await axios.get(url, { responseType: 'text', timeout: 20000, headers });
    return parseEntries(response.data as string);
  } catch (e: unknown) {
    const status = (e as { response?: { status?: number } })?.response?.status;
    if ((status === 429 || status === 503) && retry > 0) {
      await new Promise(r => setTimeout(r, 3000));
      return fetchAndParse(query, start, maxResults, retry - 1);
    }
    throw e;
  }
}

function parseEntries(xml: string) {
  const entries = xml.match(/<entry>([\s\S]*?)<\/entry>/g) ?? [];

  return entries.map((entry) => {
    const get = (tag: string) => {
      const match = entry.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`));
      return match ? match[1].trim().replace(/\s+/g, ' ') : '';
    };
    const authorsRaw = [...entry.matchAll(/<name>([\s\S]*?)<\/name>/g)];
    const authors = authorsRaw.slice(0, 2).map(m => m[1].trim()).join(', ');
    const authorStr = authorsRaw.length > 2 ? `${authors} et al.` : authors;
    const termMatches = [...entry.matchAll(/term="([^"]+)"/g)];
    const categories = detectCategories(termMatches.map(m => m[1]));
    const arxivId = extractArxivId(entry);
    return {
      arxivId,
      originalTitle: get('title'),
      summary: get('summary'),
      author: authorStr || '不明',
      categories,
      published: get('published'),
    };
  }).filter(a => a.originalTitle.length > 0 && a.arxivId.length > 0);
}

type ParsedArticle = Awaited<ReturnType<typeof fetchAndParse>>[number];

function dedupe(articles: ParsedArticle[]): ParsedArticle[] {
  const seen = new Set<string>();
  return articles.filter(a => {
    if (seen.has(a.arxivId)) return false;
    seen.add(a.arxivId);
    return true;
  });
}

export async function fetchArxivArticles(
  query?: string,
  maxResults: number = 30,
  randomize: boolean = false,
  page: number = 0
): Promise<ArxivArticle[]> {
  const start = randomize ? Math.floor(Math.random() * 60) : page * maxResults;

  let parsed: ParsedArticle[];

  if (query) {
    parsed = await fetchAndParse(query, page * maxResults, maxResults);
  } else {
    const main = await fetchAndParse(MAIN_QUERY, start, 24);
    await new Promise(r => setTimeout(r, 1000));
    const supplement = await fetchAndParse(SUPPLEMENT_QUERY, start, 12);
    parsed = dedupe([...supplement, ...main]).slice(0, maxResults);
  }

  const titles = parsed.map(a => a.originalTitle);
  const [translatedTitles, images] = await Promise.all([
    translateToJapanese(titles).catch(() => titles),
    Promise.all(
      parsed.map(async a => {
        const keyword = extractKeyword(a.originalTitle);
        const wikiImage = await fetchWikipediaImage(keyword).catch(() => null);
        return wikiImage ?? pickCategoryImage(a.categories[0], a.arxivId);
      })
    ),
  ]);

  return parsed.map((a, i) => {
    const fullSummary = a.summary;
    return {
      id: `arxiv-${a.arxivId}`,
      title: translatedTitles[i] ?? a.originalTitle,
      summary: fullSummary.slice(0, 120) + (fullSummary.length > 120 ? '…' : ''),
      body: fullSummary,
      author: a.author,
      categories: a.categories,
      source: 'arXiv',
      year: parseYear(a.published),
      imageUri: images[i] ?? CATEGORY_IMAGES[a.categories[0]] ?? CATEGORY_IMAGES['物理学'],
    };
  });
}
