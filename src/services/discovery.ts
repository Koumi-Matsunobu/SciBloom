import axios from 'axios';

export type DiscoveryCard = {
  id: string;
  type: 'trivia' | 'scientist';
  title: string;
  content: string;      // カード表示用（短め）
  fullContent: string;  // 詳細モーダル用（全文）
  imageUri?: string;
  tag?: string;
  wikiUrl?: string;
};

// 日本語 Wikipedia から科学者プロフィールを取得
const SCIENTISTS = [
  'アルベルト・アインシュタイン',
  'アイザック・ニュートン',
  'マリー・キュリー',
  'チャールズ・ダーウィン',
  'リチャード・ファインマン',
  'スティーヴン・ホーキング',
  'アラン・チューリング',
  'ガリレオ・ガリレイ',
  'マックス・プランク',
  'ニールス・ボーア',
  '野口英世',
  '湯川秀樹',
  '本庶佑',
  '山中伸弥',
  '南部陽一郎',
  '利根川進',
  'ロザリンド・フランクリン',
  'ニコラ・テスラ',
  'ルイ・パストゥール',
  'グレゴール・ヨハン・メンデル',
];

const TRIVIA: { content: string; tag: string; wikiKeyword?: string }[] = [
  { content: '人間の体には約37兆個の細胞が存在する。そのうち細菌細胞は人体の細胞数とほぼ同数で、私たちは半分「他者」でできている。', tag: '生物学', wikiKeyword: '細胞' },
  { content: '光が地球から月に届くまでの時間は約1.3秒。月は1年に約3.8cm ずつ地球から遠ざかっている。', tag: '天文学', wikiKeyword: '月' },
  { content: '1つの細胞の DNA を完全に伸ばすと約2メートルになる。人体全細胞の DNA を繋げると、地球から冥王星まで往復できる長さになる。', tag: '分子生物学', wikiKeyword: 'DNA' },
  { content: 'タコは3つの心臓を持ち、血液は青色。ヘモグロビンではなくヘモシアニンという銅を含む分子で酸素を運ぶ。', tag: '生物学', wikiKeyword: 'タコ' },
  { content: '宇宙で最も冷たい場所はブーメラン星雲で、温度は −272.15°C。宇宙背景放射（−270.4°C）よりも冷たい。', tag: '宇宙物理学', wikiKeyword: 'ブーメラン星雲' },
  { content: '人間の脳には約860億個のニューロンがあり、シナプスの数は銀河の星の数よりも多い。', tag: '神経科学', wikiKeyword: 'ニューロン' },
  { content: '量子力学では、粒子は観測されるまで複数の状態が重なり合って存在する。これを「重ね合わせ」という。', tag: '量子力学', wikiKeyword: '量子重ね合わせ' },
  { content: '人類が月面に置いてきた再帰反射鏡に今もレーザーを照射することで、月までの距離を数ミリ単位で計測できる。', tag: '天文学', wikiKeyword: '月レーザー測距' },
  { content: 'ダイヤモンドは炭素だけでできており、黒鉛（鉛筆の芯）も同じ炭素の同素体。構造の違いだけで性質がまったく異なる。', tag: '化学', wikiKeyword: 'ダイヤモンド' },
  { content: '地球上のすべての砂浜の砂粒の数より、宇宙に存在する星の数の方が多いと推定されている。', tag: '天文学', wikiKeyword: '宇宙の構造' },
  { content: 'ウイルスは生物と無生物の境界線上にいる存在。自力で増殖できず、細胞に寄生することでしか複製できない。', tag: '微生物学', wikiKeyword: 'ウイルス' },
  { content: '水は唯一、固体（氷）が液体より密度が低い物質の一つ。この性質のおかげで湖は上から凍り、水中生物が生き残れる。', tag: '化学', wikiKeyword: '水の性質' },
  { content: 'GPS 衛星は相対性理論（時間の遅れ）を補正しないと、1日に約10km の位置誤差が生じる。アインシュタインの理論は実用技術に直結している。', tag: '物理学', wikiKeyword: 'GPS' },
  { content: 'CRISPR-Cas9 はバクテリアの免疫機構を応用したゲノム編集技術。2020年にノーベル化学賞を受賞した。', tag: '分子生物学', wikiKeyword: 'CRISPR' },
  { content: '「4色あれば地図のすべての隣接領域を異なる色で塗り分けられる」（四色定理）。1976年、コンピュータを用いて初めて証明された。', tag: '数学', wikiKeyword: '四色定理' },
  { content: 'ブラックホールの境界（事象の地平面）を越えると、二度と外には出られない。光でさえも脱出できない。', tag: '天体物理学', wikiKeyword: 'ブラックホール' },
  { content: '鉄は核融合で作られる最終産物。星はそれ以上重い元素を融合できず、鉄の核が形成されると超新星爆発が起こる。', tag: '天体物理学', wikiKeyword: '超新星爆発' },
  { content: 'アリは地球上で最も多い昆虫の一種。全アリの総重量は人類全体の総重量を超えるという試算もある。', tag: '生態学', wikiKeyword: 'アリ' },
  { content: '量子もつれ状態にある2粒子は、どれだけ離れていても一方を観測すると即座にもう一方の状態が確定する。アインシュタインは「不気味な遠隔作用」と呼んだ。', tag: '量子力学', wikiKeyword: '量子もつれ' },
  { content: '人間の目は約1000万色を識別できるが、言語として名前のある色は文化によって異なり、色の認識自体が言語の影響を受ける。', tag: '認知科学', wikiKeyword: '色覚' },
];

async function fetchScientist(name: string): Promise<DiscoveryCard | null> {
  try {
    const res = await axios.get(
      `https://ja.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name)}`,
      { timeout: 8000 }
    );
    const data = res.data;
    if (!data?.extract) return null;
    const full = data.extract as string;
    return {
      id: `scientist-${name}`,
      type: 'scientist',
      title: data.titles?.normalized ?? name,
      content: full.slice(0, 200) + (full.length > 200 ? '…' : ''),
      fullContent: full,
      imageUri: data.thumbnail?.source ?? undefined,
      tag: data.description ?? '科学者',
      wikiUrl: data.content_urls?.mobile?.page ?? `https://ja.wikipedia.org/wiki/${encodeURIComponent(name)}`,
    };
  } catch {
    return null;
  }
}

function pickRandom<T>(arr: T[], n: number): T[] {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

export async function fetchDiscoveryCards(count = 6): Promise<DiscoveryCard[]> {
  const triviaCount = Math.ceil(count / 2);
  const scientistCount = count - triviaCount;

  // 豆知識カードを生成
  const triviaCards: DiscoveryCard[] = pickRandom(TRIVIA, triviaCount).map((t, i) => ({
    id: `trivia-${Date.now()}-${i}`,
    type: 'trivia',
    title: '科学の豆知識',
    content: t.content,
    fullContent: t.content,
    tag: t.tag,
    wikiUrl: t.wikiKeyword
      ? `https://ja.wikipedia.org/wiki/${encodeURIComponent(t.wikiKeyword)}`
      : undefined,
  }));

  // 科学者カードを取得
  const scientistNames = pickRandom(SCIENTISTS, scientistCount + 2); // 余分に取得（失敗対策）
  const scientistResults = await Promise.allSettled(
    scientistNames.map(name => fetchScientist(name))
  );
  const scientistCards = scientistResults
    .filter((r): r is PromiseFulfilledResult<DiscoveryCard> => r.status === 'fulfilled' && r.value !== null)
    .map(r => r.value)
    .slice(0, scientistCount);

  // シャッフルして返す
  return [...triviaCards, ...scientistCards].sort(() => Math.random() - 0.5);
}
