import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Platform, Text, View, FlatList, TouchableOpacity, ActivityIndicator, Image, RefreshControl, TextInput, ScrollView, NativeScrollEvent, NativeSyntheticEvent, Modal, Linking } from 'react-native';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { RootStackParamList } from '../../App';
import { Article, CATEGORY_COLORS, ALL_CATEGORIES } from '../data/articles';
import { pickCategoryImage } from '../data/articles';
import { fetchDiscoveryCards, type DiscoveryCard } from '../services/discovery';
import { fetchArxivArticles } from '../services/arxiv';
import { fetchPubMedArticles } from '../services/pubmed';
import { fetchBioRxivArticles } from '../services/biorxiv';
import { fetchMedRxivArticles } from '../services/medrxiv';
import { fetchOpenAlexArticles } from '../services/openalex';
import { fetchCiNiiArticles } from '../services/cinii';
import { translateToJapanese } from '../services/translate';
import { getRefreshMode, getAutoInterval, REFRESH_OPTIONS, AUTO_INTERVAL_OPTIONS } from '../services/settings';
import UserRecommendationModal from '../components/UserRecommendationModal';
import { supabase } from '../services/supabase';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;
type FeedItem = ({ _type: 'article' } & Article) | ({ _type: 'discovery' } & DiscoveryCard);

function DiscoveryCardView({ card }: { card: DiscoveryCard }) {
  const [showDetail, setShowDetail] = useState(false);
  const isScientist = card.type === 'scientist';

  return (
    <>
      <TouchableOpacity style={discoveryStyles.card} onPress={() => setShowDetail(true)} activeOpacity={0.82}>
        <View style={[discoveryStyles.topBar, { backgroundColor: isScientist ? '#1A237E' : '#1B5E20' }]}>
          <Text style={discoveryStyles.topBarText}>{isScientist ? '👨‍🔬 科学者' : '💡 豆知識'}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {card.tag && <Text style={discoveryStyles.tagText}>{card.tag}</Text>}
            <Text style={discoveryStyles.tapHint}>タップで詳細 ›</Text>
          </View>
        </View>
        <View style={discoveryStyles.body}>
          {isScientist && card.imageUri && (
            <Image source={{ uri: card.imageUri }} style={discoveryStyles.scientistImage} />
          )}
          <View style={{ flex: 1 }}>
            {isScientist && <Text style={discoveryStyles.scientistName}>{card.title}</Text>}
            <Text style={discoveryStyles.content}>{card.content}</Text>
          </View>
        </View>
      </TouchableOpacity>

      {/* 詳細モーダル */}
      <Modal visible={showDetail} transparent animationType="slide">
        <TouchableOpacity style={discoveryStyles.overlay} activeOpacity={1} onPress={() => setShowDetail(false)}>
          <TouchableOpacity style={discoveryStyles.detailSheet} activeOpacity={1}>
            <View style={[discoveryStyles.detailTopBar, { backgroundColor: isScientist ? '#1A237E' : '#1B5E20' }]}>
              <Text style={discoveryStyles.topBarText}>{isScientist ? '👨‍🔬 科学者' : '💡 豆知識'}</Text>
              {card.tag && <Text style={discoveryStyles.tagText}>{card.tag}</Text>}
            </View>
            <ScrollView style={discoveryStyles.detailScroll} showsVerticalScrollIndicator={false}>
              {isScientist && card.imageUri && (
                <View style={discoveryStyles.detailImageWrap}>
                  <Image source={{ uri: card.imageUri }} style={discoveryStyles.detailImage} />
                </View>
              )}
              <Text style={discoveryStyles.detailTitle}>{card.title}</Text>
              <Text style={discoveryStyles.detailContent}>{card.fullContent}</Text>
              {card.wikiUrl && (
                <TouchableOpacity
                  style={discoveryStyles.wikiBtn}
                  onPress={() => Linking.openURL(card.wikiUrl!)}
                >
                  <Text style={discoveryStyles.wikiBtnText}>Wikipedia で続きを読む →</Text>
                </TouchableOpacity>
              )}
              <View style={{ height: 24 }} />
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const discoveryStyles = StyleSheet.create({
  card: {
    marginBottom: 12, borderRadius: 16, overflow: 'hidden',
    backgroundColor: '#0D1117',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15, shadowRadius: 8, elevation: 4,
  },
  topBar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 8,
  },
  topBarText: { color: '#fff', fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  tagText: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '600' },
  body: { flexDirection: 'row', padding: 16, gap: 12 },
  scientistImage: { width: 72, height: 72, borderRadius: 36, borderWidth: 2, borderColor: 'rgba(255,255,255,0.2)' },
  scientistName: { fontSize: 16, fontWeight: 'bold', color: '#E3F2FD', marginBottom: 6 },
  content: { fontSize: 14, color: '#B0BEC5', lineHeight: 21 },
  tapHint: { fontSize: 10, color: 'rgba(255,255,255,0.5)', fontWeight: '600' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  detailSheet: { backgroundColor: '#0D1117', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '85%', overflow: 'hidden' },
  detailTopBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  detailScroll: { padding: 20 },
  detailImageWrap: { alignItems: 'center', marginBottom: 16 },
  detailImage: { width: 120, height: 120, borderRadius: 60, borderWidth: 3, borderColor: 'rgba(255,255,255,0.2)' },
  detailTitle: { fontSize: 22, fontWeight: 'bold', color: '#E3F2FD', marginBottom: 14 },
  detailContent: { fontSize: 15, color: '#CFD8DC', lineHeight: 26 },
  wikiBtn: { marginTop: 20, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  wikiBtnText: { color: '#80CBC4', fontWeight: '700', fontSize: 14 },
});

function ArticleCard({ article, onPress }: { article: Article; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      {article.imageUri && (
        <Image source={{ uri: article.imageUri }} style={styles.cardImage} resizeMode="cover" />
      )}
      <View style={styles.cardBody}>
        <View style={styles.badgeRow}>
          {article.categories.map(cat => (
            <View key={cat} style={[styles.categoryBadge, { backgroundColor: CATEGORY_COLORS[cat] ?? '#888' }]}>
              <Text style={styles.categoryText}>{cat}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.cardTitle}>{article.title}</Text>
        <Text style={styles.cardSummary} numberOfLines={2}>{article.summary}</Text>
        <View style={styles.cardFooter}>
          <Text style={styles.cardAuthor}>著者：{article.author}</Text>
          <Text style={styles.cardSource}>{article.source}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const TAGLINE = '深く潜る。鋭く咲く。';

export default function HomeScreen({ navigation }: Props) {
  const [allArticles, setAllArticles] = useState<Article[]>([]);
  const [searchResults, setSearchResults] = useState<Article[]>([]);
  const [discoveryCards, setDiscoveryCards] = useState<DiscoveryCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searching, setSearching] = useState(false);
  const [loadingMoreSearch, setLoadingMoreSearch] = useState(false);
  const [searchPage, setSearchPage] = useState(0);
  const [hasMoreSearch, setHasMoreSearch] = useState(false);
  const [query, setQuery] = useState('');
  const [searchMode, setSearchMode] = useState(false);
  const [searchType, setSearchType] = useState<'article' | 'user'>('article');
  const [userResults, setUserResults] = useState<{ id: string; display_name: string | null; username: string | null; avatar_url: string | null; interests: string[] }[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const loadingRef = useRef(false);
  const pageRef = useRef(0);
  const flatListRef = useRef<FlatList>(null);
  const lastLoadNewerRef = useRef(0); // クールダウン用タイムスタンプ

  // FeedArticle → Article 変換
  const toArticle = (a: { arxivId: string; originalTitle: string; summary: string; author: string; categories: string[]; published: string; source: string }): Article => ({
    id: a.arxivId,
    title: a.originalTitle,
    summary: a.summary.slice(0, 120) + (a.summary.length > 120 ? '…' : ''),
    body: a.summary,
    author: a.author,
    categories: a.categories,
    source: a.source,
    year: new Date(a.published).getFullYear() || new Date().getFullYear(),
    imageUri: pickCategoryImage(a.categories[0] ?? '物理学', a.arxivId),
  });

  // 複数ソースからシャッフルして統合
  const fetchAllSources = async (page: number, randomize = false): Promise<Article[]> => {
    const [arxiv, pubmed, biorxiv, medrxiv, openalex, cinii] = await Promise.allSettled([
      fetchArxivArticles(undefined, 20, randomize, page),
      fetchPubMedArticles(page, 6),
      fetchBioRxivArticles(page, 5),
      fetchMedRxivArticles(page, 5),
      fetchOpenAlexArticles(page, 8),
      fetchCiNiiArticles(page, 8),
    ]);

    // arXiv以外のタイトルを翻訳（キャッシュ済みなら即返る）
    const externalArticles = [
      ...(pubmed.status === 'fulfilled' ? pubmed.value : []),
      ...(biorxiv.status === 'fulfilled' ? biorxiv.value : []),
      ...(medrxiv.status === 'fulfilled' ? medrxiv.value : []),
      ...(openalex.status === 'fulfilled' ? openalex.value : []),
      ...(cinii.status === 'fulfilled' ? cinii.value : []),
    ];
    const externalTitles = externalArticles.map(a => a.originalTitle);
    const translatedTitles = externalTitles.length > 0
      ? await translateToJapanese(externalTitles).catch((e) => {
          console.error('[translateExternal]', e);
          return externalTitles;
        })
      : [];

    const combined: Article[] = [
      ...(arxiv.status === 'fulfilled' ? arxiv.value : []),
      ...externalArticles.map((a, i) => toArticle({ ...a, originalTitle: translatedTitles[i] ?? a.originalTitle })),
    ];

    // シャッフルで情報を切れ目なく混ぜる
    for (let i = combined.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [combined[i], combined[j]] = [combined[j], combined[i]];
    }
    return combined;
  };

  const loadArticles = useCallback(async (isRefresh = false) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    if (isRefresh) setRefreshing(true);
    try {
      pageRef.current = 0;
      const [data, discoveries] = await Promise.all([
        fetchAllSources(0, isRefresh),
        fetchDiscoveryCards(10),
      ]);
      setAllArticles(data);
      setDiscoveryCards(discoveries);
    } catch (e) {
      console.error('[loadArticles]', e);
    }
    setLoading(false);
    setRefreshing(false);
    loadingRef.current = false;
  }, []);

  const loadNewer = useCallback(async () => {
    if (loadingRef.current || loadingMore) return;
    setLoadingMore(true);
    loadingRef.current = true;
    try {
      const data = await fetchAllSources(0, true); // randomize=trueで毎回新鮮な記事
      setAllArticles(prev => {
        const existingIds = new Set(prev.map(a => a.id));
        const fresh = data.filter(a => !existingIds.has(a.id));
        return [...fresh, ...prev]; // 先頭に追加
      });
    } catch (e) {
      console.error('[loadNewer]', e);
    }
    setLoadingMore(false);
    loadingRef.current = false;
  }, [loadingMore]);

  const COOLDOWN_MS = 5 * 60 * 1000; // 5分

  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const now = Date.now();
    if (y < 60 && !loadingRef.current && !loadingMore && now - lastLoadNewerRef.current > COOLDOWN_MS) {
      lastLoadNewerRef.current = now;
      loadNewer();
    }
  }, [loadNewer, loadingMore]);

  useFocusEffect(
    useCallback(() => {
      // 未読通知数を取得
      supabase.from('notifications').select('id', { count: 'exact' }).eq('read', false)
        .then(({ count }) => setUnreadCount(count ?? 0));
      loadArticles();
      Promise.all([getRefreshMode(), getAutoInterval()]).then(([mode, autoInterval]) => {
        if (timerRef.current) clearInterval(timerRef.current);
        // 手動以外: そのモードのインターバルで自動更新
        const modeOpt = REFRESH_OPTIONS.find(o => o.value === mode);
        if (modeOpt?.intervalMs) {
          timerRef.current = setInterval(() => loadArticles(true), modeOpt.intervalMs);
          return;
        }
        // 手動: autoIntervalが設定されていれば追加で自動更新
        if (mode === 'manual') {
          const intervalOpt = AUTO_INTERVAL_OPTIONS.find(o => o.value === autoInterval);
          if (intervalOpt?.intervalMs) {
            timerRef.current = setInterval(() => loadArticles(true), intervalOpt.intervalMs);
          }
        }
      });
      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
      };
    }, [loadArticles])
  );

  const toggleCategory = (cat: string) => {
    setSelectedCategories(prev =>
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    );
  };

  // テキスト＋カテゴリの複合フィルタリング（body本文も対象）
  const filteredArticles = useMemo(() => {
    let result = searchMode ? searchResults : allArticles;
    if (!searchMode && query.trim()) {
      const q = query.toLowerCase();
      result = result.filter(a =>
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        (a.body ?? '').toLowerCase().includes(q) ||
        a.categories.some(c => c.toLowerCase().includes(q)) ||
        a.author.toLowerCase().includes(q)
      );
    }
    if (selectedCategories.length > 0) {
      result = result.filter(a =>
        selectedCategories.some(cat => a.categories.includes(cat))
      );
    }
    return result;
  }, [query, allArticles, searchResults, searchMode, selectedCategories]);

  // 記事の合間に discovery カードを差し込む（検索・フィルター中は除外）
  const feedItems = useMemo((): FeedItem[] => {
    const isFiltered = searchMode || selectedCategories.length > 0;
    if (isFiltered) return filteredArticles.map(a => ({ _type: 'article' as const, ...a }));

    const result: FeedItem[] = [];
    let discIdx = 0;
    let countdown = Math.floor(Math.random() * 2) + 2; // 2〜3件ごと

    for (const article of filteredArticles) {
      result.push({ _type: 'article', ...article });
      countdown--;
      if (countdown === 0 && discIdx < discoveryCards.length) {
        result.push({ _type: 'discovery', ...discoveryCards[discIdx++] });
        countdown = Math.floor(Math.random() * 2) + 2;
      }
    }
    return result;
  }, [filteredArticles, discoveryCards, searchMode, selectedCategories]);

  // 記事を1ページ分取得してマージ
  const fetchArticlePage = async (q: string, page: number): Promise<Article[]> => {
    const [arxiv, openalex, cinii] = await Promise.allSettled([
      fetchArxivArticles(`all:${q}`, 12, false, page),
      fetchOpenAlexArticles(page, 10, q),
      fetchCiNiiArticles(page, 10, q),
    ]);
    const external = [
      ...(openalex.status === 'fulfilled' ? openalex.value : []),
      ...(cinii.status === 'fulfilled' ? cinii.value : []),
    ];
    // 検索時は翻訳をスキップして速度優先（英語タイトルのまま表示）
    const combined: Article[] = [
      ...(arxiv.status === 'fulfilled' ? arxiv.value : []),
      ...external.map((a) => toArticle(a)),
    ];
    const ql = q.toLowerCase();
    const deduped = combined.filter((a, idx, arr) => arr.findIndex(x => x.id === a.id) === idx);
    const relevant = deduped.filter(a =>
      a.title.toLowerCase().includes(ql) ||
      a.summary.toLowerCase().includes(ql) ||
      (a.body ?? '').toLowerCase().includes(ql) ||
      a.author.toLowerCase().includes(ql) ||
      a.categories.some(c => c.toLowerCase().includes(ql))
    );
    return relevant.length > 0 ? relevant : deduped;
  };

  // 記事検索（直接呼び出し用 - stale state を避けるため q を引数で受け取る）
  const runArticleSearch = async (q: string) => {
    if (!q.trim()) return;
    setSearchMode(true);
    setSearchType('article');
    setSearching(true);
    setSearchResults([]);
    setSearchPage(0);
    try {
      const results = await fetchArticlePage(q.trim(), 0);
      setSearchResults(results);
      setHasMoreSearch(results.length >= 20);
    } catch (e) {
      console.error('[articleSearch]', e);
    }
    setSearching(false);
  };

  // ユーザー検索（直接呼び出し用）
  const runUserSearch = async (q: string) => {
    if (!q.trim()) return;
    setSearchMode(true);
    setSearchType('user');
    setSearching(true);
    const keyword = q.trim().startsWith('@') ? q.trim().slice(1) : q.trim();
    try {
      const { data } = await supabase
        .from('profiles')
        .select('id, display_name, username, avatar_url, interests')
        .or(`username.ilike.%${keyword}%,display_name.ilike.%${keyword}%`)
        .limit(40);
      setUserResults((data ?? []) as typeof userResults);
    } catch (e) {
      console.error('[userSearch]', e);
      setUserResults([]);
    } finally {
      setSearching(false);
    }
  };

  // 検索バーから呼ばれるエントリーポイント（@ 始まりで自動切替）
  const handleSearch = async () => {
    const q = query.trim();
    if (!q) return;
    if (q.startsWith('@')) {
      await runUserSearch(q);
    } else {
      await runArticleSearch(q);
    }
  };

  // 検索結果の追加読み込み
  const handleLoadMoreSearch = async () => {
    if (loadingMoreSearch || !query.trim()) return;
    setLoadingMoreSearch(true);
    const nextPage = searchPage + 1;
    try {
      const results = await fetchArticlePage(query.trim(), nextPage);
      setSearchResults(prev => {
        const seen = new Set(prev.map(a => a.id));
        return [...prev, ...results.filter(a => !seen.has(a.id))];
      });
      setHasMoreSearch(results.length >= 10);
      setSearchPage(nextPage);
    } catch (e) {
      console.error('[loadMoreSearch]', e);
    }
    setLoadingMoreSearch(false);
  };

  const handleClearSearch = () => {
    setQuery('');
    setSearchMode(false);
    setSearchResults([]);
    setUserResults([]);
    setSearchType('article');
    setSearchPage(0);
    setSelectedCategories([]);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.loadingInner}>
          <ActivityIndicator size="large" color="#2196F3" />
          <Text style={styles.loadingText}>SciBloom</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {/* タイトル：タップで一番上へスクロール */}
        <TouchableOpacity onPress={() => flatListRef.current?.scrollToOffset({ offset: 0, animated: true })} activeOpacity={0.7}>
          <Text style={styles.headerTitle}>SciBloom</Text>
          <Text style={styles.headerSubtitle}>{TAGLINE}</Text>
        </TouchableOpacity>
        <View style={styles.headerButtons}>
          {/* Web のみリロードボタン */}
          {Platform.OS === 'web' && (
            <TouchableOpacity onPress={() => loadArticles(true)} style={styles.headerButton} disabled={refreshing}>
              <Text style={[styles.headerIcon, refreshing && { opacity: 0.4 }]}>↺</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => navigation.navigate('Messages')} style={styles.headerButton}>
            <Text style={styles.headerIcon}>💬</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('Library')} style={styles.headerButton}>
            <Text style={styles.headerIcon}>🔖</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('Notifications')} style={styles.headerButton}>
            <View>
              <Text style={styles.headerIcon}>🔔</Text>
              {unreadCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('Profile')} style={styles.headerButton}>
            <Text style={styles.headerIcon}>👤</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('Settings')} style={styles.headerButton}>
            <Text style={styles.headerIcon}>⚙</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 検索バー */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="キーワードで検索..."
            placeholderTextColor="#aaa"
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
            blurOnSubmit={false}
            onKeyPress={(e: any) => {
              if (Platform.OS === 'web' && e.nativeEvent?.key === 'Enter') handleSearch();
            }}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={handleClearSearch}>
              <Text style={styles.clearButton}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={[styles.searchButton, searching && styles.searchButtonDisabled]}
          onPress={handleSearch}
          disabled={searching}
        >
          {searching
            ? <ActivityIndicator size="small" color="#fff" />
            : <Text style={styles.searchButtonText}>検索</Text>
          }
        </TouchableOpacity>
      </View>
      {!searchMode && (
        <Text style={styles.searchHint}>@ユーザー名 でユーザー検索</Text>
      )}

      {/* 検索モード：記事/ユーザー タブ */}
      {searchMode ? (
        <View style={styles.searchTabs}>
          <TouchableOpacity
            style={[styles.searchTab, searchType === 'article' && styles.searchTabActive]}
            onPress={() => runArticleSearch(query)}
          >
            <Text style={[styles.searchTabText, searchType === 'article' && styles.searchTabTextActive]}>📄 記事</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.searchTab, searchType === 'user' && styles.searchTabActive]}
            onPress={() => runUserSearch(query)}
          >
            <Text style={[styles.searchTabText, searchType === 'user' && styles.searchTabTextActive]}>👤 ユーザー</Text>
          </TouchableOpacity>
        </View>
      ) : (
        /* カテゴリフィルター */
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.categoryScroll}
          contentContainerStyle={styles.categoryScrollContent}
        >
          {ALL_CATEGORIES.map(cat => {
            const active = selectedCategories.includes(cat);
            const color = CATEGORY_COLORS[cat] ?? '#2196F3';
            return (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.categoryChip,
                  { borderColor: color },
                  active
                    ? { backgroundColor: color }
                    : { backgroundColor: `${color}18` },
                ]}
                onPress={() => toggleCategory(cat)}
              >
                <Text style={[styles.categoryChipText, { color: active ? '#fff' : color }]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {(searchMode || selectedCategories.length > 0) && (
        <View style={styles.searchStatus}>
          <Text style={styles.searchStatusText}>
            {searchType === 'user' ? `${userResults.length}人` : `${filteredArticles.length}件`}
            {query ? `「${query}」` : ''}
            {selectedCategories.length > 0 ? ` · ${selectedCategories.join('・')}` : ''}
          </Text>
          <TouchableOpacity onPress={handleClearSearch}>
            <Text style={styles.clearAllText}>クリア</Text>
          </TouchableOpacity>
        </View>
      )}

      {searchMode && searchType === 'user' ? null : <FlatList
        data={feedItems}
        keyExtractor={(item) => item._type === 'article' ? item.id : item.id}
        renderItem={({ item }) =>
          item._type === 'discovery'
            ? <DiscoveryCardView card={item} />
            : <ArticleCard article={item} onPress={() => navigation.navigate('Detail', { article: item })} />
        }
        ref={flatListRef}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
        onScroll={!searchMode && selectedCategories.length === 0 ? handleScroll : undefined}
        scrollEventThrottle={200}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadArticles(true)}
            tintColor="#2196F3"
          />
        }
        ListHeaderComponent={
          loadingMore ? <ActivityIndicator color="#2196F3" style={{ marginVertical: 12 }} /> : null
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>該当する記事が見つかりませんでした</Text>
          </View>
        }
        ListFooterComponent={
          searchMode && searchType === 'article' && !searching ? (
            hasMoreSearch ? (
              <TouchableOpacity style={styles.loadMoreBtn} onPress={handleLoadMoreSearch} disabled={loadingMoreSearch}>
                {loadingMoreSearch
                  ? <ActivityIndicator color="#2196F3" />
                  : <Text style={styles.loadMoreText}>もっと読み込む</Text>
                }
              </TouchableOpacity>
            ) : searchResults.length > 0 ? (
              <Text style={styles.noMoreText}>すべての結果を表示しました</Text>
            ) : null
          ) : null
        }
      />}

      {/* ユーザー検索結果 */}
      {searchMode && searchType === 'user' && (
        <ScrollView style={styles.userList} contentContainerStyle={{ padding: 16 }}>
          {searching ? (
            <ActivityIndicator color="#2196F3" style={{ marginTop: 40 }} />
          ) : userResults.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>ユーザーが見つかりません</Text>
              <Text style={{ color: '#aaa', fontSize: 13, marginTop: 4 }}>@ユーザーID または 名前で検索</Text>
            </View>
          ) : userResults.map(user => {
            const name = user.display_name ?? user.username ?? '不明';
            const initial = name[0]?.toUpperCase() ?? '?';
            return (
              <TouchableOpacity
                key={user.id}
                style={styles.userCard}
                onPress={() => navigation.navigate('UserProfile', { userId: user.id })}
                activeOpacity={0.75}
              >
                {user.avatar_url
                  ? <Image source={{ uri: user.avatar_url }} style={styles.userAvatar} />
                  : <View style={styles.userAvatarPlaceholder}><Text style={styles.userAvatarInitial}>{initial}</Text></View>
                }
                <View style={styles.userInfo}>
                  <Text style={styles.userName}>{name}</Text>
                  {user.username && <Text style={styles.userHandle}>@{user.username}</Text>}
                  {user.interests?.length > 0 && (
                    <View style={styles.userInterests}>
                      {user.interests.slice(0, 3).map((interest: string) => (
                        <View key={interest} style={[styles.interestTag, { backgroundColor: CATEGORY_COLORS[interest] ? `${CATEGORY_COLORS[interest]}22` : '#F0F4FF' }]}>
                          <Text style={[styles.interestTagText, { color: CATEGORY_COLORS[interest] ?? '#2196F3' }]}>{interest}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      <UserRecommendationModal
        onNavigateToProfile={(userId) => navigation.navigate('UserProfile', { userId })}
      />
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F5F5' },
  loadingInner: { alignItems: 'center' },
  loadingText: { fontSize: 24, fontWeight: 'bold', color: '#2196F3', marginTop: 12 },
  header: {
    paddingTop: Platform.OS === 'web' ? 20 : 60, paddingBottom: 16, paddingHorizontal: 20,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E0E0E0',
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end',
  },
  headerTitle: { fontSize: 28, fontWeight: 'bold', color: '#1A1A1A' },
  headerSubtitle: { fontSize: 13, color: '#888', marginTop: 2 },
  headerButtons: { flexDirection: 'row', alignItems: 'center', paddingBottom: 4 },
  headerButton: { paddingLeft: 16 },
  badge: { position: 'absolute', top: -4, right: -6, backgroundColor: '#F44336', borderRadius: 8, minWidth: 16, height: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '700' },
  headerIcon: { fontSize: 22 },
  searchContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    paddingHorizontal: 12,
    marginRight: 8,
  },
  searchIcon: { fontSize: 14, marginRight: 6 },
  searchInput: { flex: 1, fontSize: 15, color: '#1A1A1A', paddingVertical: 10 },
  clearButton: { fontSize: 14, color: '#aaa', paddingHorizontal: 4 },
  searchButton: {
    backgroundColor: '#2196F3',
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 56,
  },
  searchButtonDisabled: { opacity: 0.6 },
  searchButtonText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  searchHint: { fontSize: 11, color: '#bbb', paddingHorizontal: 16, paddingBottom: 4, backgroundColor: '#fff' },
  categoryScroll: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F0F0F0', flexShrink: 0 },
  categoryScrollContent: { paddingHorizontal: 16, paddingVertical: 10, alignItems: 'center', flexDirection: 'row' },
  categoryChip: {
    borderWidth: 1.5, borderColor: '#DDD', borderRadius: 16,
    paddingHorizontal: 14, paddingVertical: 7,
    marginRight: 8, backgroundColor: '#fff',
    justifyContent: 'center', alignItems: 'center',
    flexShrink: 0,
  },
  categoryChipText: { fontSize: 12, fontWeight: '600', lineHeight: 16 },
  categoryChipTextActive: { color: '#fff', fontWeight: '700' },
  searchStatus: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#EEF6FF',
  },
  searchStatusText: { fontSize: 13, color: '#2196F3' },
  clearAllText: { fontSize: 13, color: '#2196F3', fontWeight: '600' },
  list: { padding: 16, paddingBottom: 32 },
  card: {
    marginBottom: 12, backgroundColor: '#fff', borderRadius: 16,
    overflow: 'hidden', shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08,
    shadowRadius: 8, elevation: 3,
  },
  cardImage: { width: '100%', height: 160 },
  cardBody: { padding: 16 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 },
  categoryBadge: {
    borderRadius: 20, paddingHorizontal: 10,
    paddingVertical: 4, marginRight: 6, marginBottom: 4,
  },
  categoryText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  cardTitle: { fontSize: 16, fontWeight: 'bold', color: '#1A1A1A', lineHeight: 22, marginBottom: 8 },
  cardSummary: { fontSize: 14, color: '#555', lineHeight: 20, marginBottom: 12 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardAuthor: { fontSize: 12, color: '#888' },
  cardSource: { fontSize: 12, color: '#2196F3', fontWeight: '600' },
  emptyContainer: { paddingTop: Platform.OS === 'web' ? 20 : 60, alignItems: 'center' },
  emptyText: { fontSize: 15, color: '#aaa' },
  searchTabs: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  searchTab: { flex: 1, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  searchTabActive: { borderBottomColor: '#2196F3' },
  searchTabText: { fontSize: 14, fontWeight: '600', color: '#aaa' },
  searchTabTextActive: { color: '#2196F3' },
  loadMoreBtn: { margin: 16, paddingVertical: 14, backgroundColor: '#fff', borderRadius: 12, alignItems: 'center', borderWidth: 1.5, borderColor: '#2196F3' },
  loadMoreText: { color: '#2196F3', fontWeight: '700', fontSize: 15 },
  noMoreText: { textAlign: 'center', color: '#bbb', fontSize: 13, paddingVertical: 20 },
  userList: { flex: 1, backgroundColor: '#F5F5F5' },
  userCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 16, padding: 14, marginBottom: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  userAvatar: { width: 52, height: 52, borderRadius: 26 },
  userAvatarPlaceholder: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#2196F3', justifyContent: 'center', alignItems: 'center' },
  userAvatarInitial: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  userInfo: { flex: 1, marginLeft: 14 },
  userName: { fontSize: 16, fontWeight: '700', color: '#1A1A1A' },
  userHandle: { fontSize: 13, color: '#888', marginTop: 2 },
  userInterests: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6, gap: 4 },
  interestTag: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  interestTagText: { fontSize: 11, fontWeight: '600' },
});
