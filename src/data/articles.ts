export type Article = {
  id: string;
  title: string;
  summary: string;
  body: string;
  author: string;
  categories: string[];  // 複数カテゴリ対応
  source: string;
  year: number;
  imageUri?: string;
};

export const ALL_CATEGORIES = [
  '物理学',
  '数学',
  'コンピュータサイエンス',
  '定量的生物学',
  '定量的財務',
  '統計学',
  '電気工学・システム科学',
  '経済学',
  '化学',
  '医学・歯学',
] as const;

export type CategoryName = typeof ALL_CATEGORIES[number];

export const CATEGORY_COLORS: Record<string, string> = {
  '物理学':               '#F0883A',
  '数学':                 '#5B90EF',
  'コンピュータサイエンス': '#38C0D8',
  '定量的生物学':          '#4EC87A',
  '定量的財務':            '#EC7AAE',
  '統計学':               '#4A70BB',
  '電気工学・システム科学': '#D4B82A',
  '経済学':               '#E86060',
  '化学':                 '#84C83A',
  '医学・歯学':            '#9AADB8',
};

export const CATEGORY_IMAGES_POOL: Record<string, string[]> = {
  '物理学': [
    'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1453847668862-487637052f8a?w=600&auto=format&fit=crop&q=80',
  ],
  '数学': [
    'https://images.unsplash.com/photo-1509228468518-180dd4864904?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1596495578065-6e0763fa1178?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1612428531170-cd9ffc6c0830?w=600&auto=format&fit=crop&q=80',
  ],
  'コンピュータサイエンス': [
    'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1555949963-ff9fe0c870eb?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1677442135703-1787eea5ce01?w=600&auto=format&fit=crop&q=80',
  ],
  '定量的生物学': [
    'https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1530026405186-ed1f139313f8?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1576086213369-97a306d36557?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1507413245164-6160d8298b31?w=600&auto=format&fit=crop&q=80',
  ],
  '定量的財務': [
    'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1642790551116-18e4a6e3982f?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1579532537598-459ecdaf39cc?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1501167786227-4cba60f6d58f?w=600&auto=format&fit=crop&q=80',
  ],
  '統計学': [
    'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1543286386-2e659306cd6c?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=600&auto=format&fit=crop&q=80',
  ],
  '電気工学・システム科学': [
    'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1573164713714-d95e436ab8d6?w=600&auto=format&fit=crop&q=80',
  ],
  '経済学': [
    'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1444653614773-995cb1ef9efa?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=600&auto=format&fit=crop&q=80',
  ],
  '化学': [
    'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1603126857599-f6e157fa2fe6?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1554475901-4538ddfbccc2?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1628863353691-0071c8c1874c?w=600&auto=format&fit=crop&q=80',
  ],
  '医学・歯学': [
    'https://images.unsplash.com/photo-1559757175-0eb30cd8c063?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1530026405186-ed1f139313f8?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1584820927498-cfe5211fd8bf?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=600&auto=format&fit=crop&q=80',
  ],
};

export function pickCategoryImage(category: string, seed: string): string {
  const pool = CATEGORY_IMAGES_POOL[category] ?? CATEGORY_IMAGES_POOL['物理学'];
  // seedから決定論的にpick（同じ記事は常に同じ画像）
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return pool[hash % pool.length];
}

export const CATEGORY_IMAGES: Record<string, string> = Object.fromEntries(
  Object.entries(CATEGORY_IMAGES_POOL).map(([k, v]) => [k, v[0]])
);

// arXivカテゴリID → 表示カテゴリ名
export const ARXIV_CATEGORY_MAP: Record<string, string> = {
  // 物理学
  'physics':           '物理学',
  'astro-ph':          '物理学',
  'cond-mat':          '物理学',
  'gr-qc':             '物理学',
  'hep-ex':            '物理学',
  'hep-lat':           '物理学',
  'hep-ph':            '物理学',
  'hep-th':            '物理学',
  'math-ph':           '物理学',
  'nlin':              '物理学',
  'nucl-ex':           '物理学',
  'nucl-th':           '物理学',
  'quant-ph':          '物理学',
  // 数学
  'math':              '数学',
  'math.AG':           '数学',
  'math.AT':           '数学',
  'math.CO':           '数学',
  'math.NT':           '数学',
  'math.ST':           '数学',
  // CS
  'cs':                'コンピュータサイエンス',
  'cs.AI':             'コンピュータサイエンス',
  'cs.LG':             'コンピュータサイエンス',
  'cs.CL':             'コンピュータサイエンス',
  'cs.CV':             'コンピュータサイエンス',
  'cs.NE':             'コンピュータサイエンス',
  'cs.RO':             'コンピュータサイエンス',
  // 定量的生物学
  'q-bio':             '定量的生物学',
  'q-bio.BM':          '定量的生物学',
  'q-bio.GN':          '定量的生物学',
  'q-bio.NC':          '定量的生物学',
  'q-bio.CB':          '定量的生物学',
  // 定量的財務
  'q-fin':             '定量的財務',
  'q-fin.PR':          '定量的財務',
  'q-fin.RM':          '定量的財務',
  'q-fin.CP':          '定量的財務',
  // 統計学
  'stat':              '統計学',
  'stat.ML':           '統計学',
  'stat.AP':           '統計学',
  'stat.TH':           '統計学',
  // 電気工学・システム科学
  'eess':              '電気工学・システム科学',
  'eess.IV':           '電気工学・システム科学',
  'eess.SP':           '電気工学・システム科学',
  'eess.SY':           '電気工学・システム科学',
  // 経済学
  'econ':              '経済学',
  'econ.TH':           '経済学',
  'econ.EM':           '経済学',
  // 化学
  'physics.chem-ph':   '化学',
  'cond-mat.mtrl-sci': '化学',
  // 医学・歯学（重複なし）
  'q-bio.TO':          '医学・歯学',
  'q-bio.PE':          '医学・歯学',
  'q-bio.QM':          '医学・歯学',
  'q-bio.OT':          '医学・歯学',
};

// カテゴリ別 arXiv検索クエリ（カテゴリ補完用）
export const CATEGORY_QUERIES: Record<string, string> = {
  '物理学':               'cat:physics OR cat:astro-ph OR cat:cond-mat OR cat:quant-ph',
  '数学':                 'cat:math',
  'コンピュータサイエンス': 'cat:cs',
  '定量的生物学':          'cat:q-bio',
  '定量的財務':            'cat:q-fin',
  '統計学':               'cat:stat',
  '電気工学・システム科学': 'cat:eess',
  '経済学':               'cat:econ',
  '化学':                 'cat:physics.chem-ph OR cat:cond-mat.mtrl-sci',
  '医学・歯学':            'cat:q-bio.TO OR cat:q-bio.PE OR cat:q-bio.QM OR cat:q-bio.OT',
};
