import axios from 'axios';

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'in', 'on', 'at', 'to', 'for',
  'with', 'by', 'from', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
  'should', 'may', 'might', 'its', 'it', 'this', 'that', 'these', 'those',
  'via', 'using', 'based', 'new', 'novel', 'study', 'analysis', 'approach',
  'method', 'model', 'models', 'toward', 'towards', 'across', 'between',
]);

export function extractKeyword(englishTitle: string): string {
  const words = englishTitle
    .replace(/[^a-zA-Z\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 3 && !STOP_WORDS.has(w.toLowerCase()));

  return words[0] ?? englishTitle.split(' ')[0];
}

export async function fetchWikipediaImage(keyword: string): Promise<string | null> {
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(keyword)}`;
    const res = await axios.get(url, { timeout: 5000 });
    return res.data?.thumbnail?.source ?? null;
  } catch {
    return null;
  }
}
