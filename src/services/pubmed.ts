import axios from 'axios';
import { ARXIV_CATEGORY_MAP } from '../data/articles';

const ESEARCH = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi';
const EFETCH  = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi';

const MEDICAL_TERMS = [
  'clinical trial', 'disease', 'cancer', 'drug', 'therapy',
  'genome', 'neuroscience', 'epidemiology', 'vaccine', 'diagnosis',
].join(' OR ');

export type FeedArticle = {
  arxivId: string;
  originalTitle: string;
  summary: string;
  author: string;
  categories: string[];
  published: string;
  source: string;
};

export async function fetchPubMedArticles(page = 0, count = 10, searchQuery?: string): Promise<FeedArticle[]> {
  const term = searchQuery
    ? `${searchQuery}[Title/Abstract] OR ${searchQuery}[MeSH Terms]`
    : MEDICAL_TERMS;
  // Step1: 最新論文IDを取得
  const searchRes = await axios.get(ESEARCH, {
    params: {
      db: 'pubmed', term, retmax: count,
      retstart: page * count, sort: 'pub+date', retmode: 'json',
    },
    timeout: 15000,
  });
  const ids: string[] = searchRes.data?.esearchresult?.idlist ?? [];
  if (ids.length === 0) return [];

  // Step2: アブストラクトをXMLで取得
  const fetchRes = await axios.get(EFETCH, {
    params: { db: 'pubmed', id: ids.join(','), rettype: 'abstract', retmode: 'xml' },
    responseType: 'text',
    timeout: 20000,
  });
  const xml: string = fetchRes.data;

  const articles: FeedArticle[] = [];
  const articleBlocks = xml.match(/<PubmedArticle>([\s\S]*?)<\/PubmedArticle>/g) ?? [];

  for (const block of articleBlocks) {
    const get = (tag: string) => {
      const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`));
      return m ? m[1].replace(/<[^>]+>/g, '').trim().replace(/\s+/g, ' ') : '';
    };
    const title = get('ArticleTitle');
    const abstract = get('AbstractText');
    const pmid = get('PMID');
    if (!title || !pmid) continue;

    const lastNames = [...block.matchAll(/<LastName>([\s\S]*?)<\/LastName>/g)];
    const authors = lastNames.slice(0, 2).map(m => m[1].trim()).join(', ');
    const authorStr = lastNames.length > 2 ? `${authors} et al.` : authors;

    const pubDate = get('PubDate') || get('ArticleDate') || '';
    const year = pubDate.match(/\d{4}/)?.[0] ?? '';

    articles.push({
      arxivId: `pubmed-${pmid}`,
      originalTitle: title,
      summary: abstract,
      author: authorStr || '不明',
      categories: ['医学・歯学'],
      published: year ? `${year}-01-01` : new Date().toISOString(),
      source: 'PubMed',
    });
  }
  return articles;
}
