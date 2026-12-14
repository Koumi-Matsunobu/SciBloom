import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Image, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform, Modal, FlatList, Share } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState, useEffect } from 'react';
import { RootStackParamList } from '../../App';
import { CATEGORY_COLORS } from '../data/articles';
import { supabase } from '../services/supabase';
import { askAboutPaper } from '../services/ai';
import { getAiUsageInfo, incrementAiUsage, addAdBonus, type AiUsageInfo, AI_DAILY_LIMITS } from '../services/aiUsage';
import { showRewardedAd } from '../services/ads';
import { WebAdBanner } from '../components/WebAdBanner';

const AI_ICON = require('../../assets/ai-icon.png');

function AiIcon({ size = 26 }: { size?: number }) {
  return <Image source={AI_ICON} style={{ width: size, height: size, borderRadius: size * 0.2 }} />;
}

type Props = NativeStackScreenProps<RootStackParamList, 'Detail'>;

type Comment = { id: string; content: string; created_at: string };
type Folder = { id: string; name: string };
type ChatMessage = { role: 'user' | 'ai'; text: string };

export default function DetailScreen({ route, navigation }: Props) {
  const { article } = route.params;
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [posting, setPosting] = useState(false);
  const [loadingComments, setLoadingComments] = useState(true);
  const [liked, setLiked] = useState(false);
  const [likeLoading, setLikeLoading] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [savedFolders, setSavedFolders] = useState<string[]>([]);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiChat, setAiChat] = useState<ChatMessage[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiUsage, setAiUsage] = useState<AiUsageInfo | null>(null);
  const [adLoading, setAdLoading] = useState(false);
  const [adCountdown, setAdCountdown] = useState<number | null>(null);

  useEffect(() => {
    loadComments();
    checkLikeStatus();
    loadFolders();
    getAiUsageInfo().then(setAiUsage);
  }, []);

  const checkLikeStatus = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase.from('likes').select('id').eq('user_id', user.id).eq('article_id', article.id).single();
    setLiked(!!data);
  };

  const loadFolders = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const [foldersRes, savedRes] = await Promise.all([
      supabase.from('folders').select('*').eq('user_id', user.id),
      supabase.from('saved_articles').select('folder_id').eq('user_id', user.id).eq('article_id', article.id),
    ]);
    setFolders(foldersRes.data ?? []);
    setSavedFolders((savedRes.data ?? []).map((s: any) => s.folder_id));
  };

  const handleLike = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setLikeLoading(true);
    if (liked) {
      await supabase.from('likes').delete().eq('user_id', user.id).eq('article_id', article.id);
      setLiked(false);
    } else {
      await supabase.from('likes').insert({ user_id: user.id, article_id: article.id, article_data: article });
      setLiked(true);
    }
    setLikeLoading(false);
  };

  const handleSaveToFolder = async (folderId: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    if (savedFolders.includes(folderId)) {
      await supabase.from('saved_articles').delete().eq('user_id', user.id).eq('folder_id', folderId).eq('article_id', article.id);
      setSavedFolders(prev => prev.filter(id => id !== folderId));
    } else {
      await supabase.from('saved_articles').insert({ user_id: user.id, folder_id: folderId, article_id: article.id, article_data: article });
      setSavedFolders(prev => [...prev, folderId]);
    }
  };

  useEffect(() => {
    loadComments();
  }, []);

  const loadComments = async () => {
    const { data } = await supabase
      .from('comments')
      .select('id, content, created_at')
      .eq('article_id', article.id)
      .order('created_at', { ascending: false });
    setComments(data ?? []);
    setLoadingComments(false);
  };

  const handlePost = async () => {
    if (!newComment.trim()) return;
    setPosting(true);
    await supabase.from('comments').insert({
      article_id: article.id,
      article_title: article.title,
      content: newComment.trim(),
    });
    setNewComment('');
    await loadComments();
    setPosting(false);
  };

  const handleExportQA = async () => {
    if (aiChat.length === 0) return;
    const date = new Date().toLocaleDateString('ja-JP');
    const lines = [
      `# ${article.title}`,
      ``,
      `> ${date} · SciBloom AI Q&A`,
      ``,
      '---',
      '',
      ...aiChat.map(msg =>
        msg.role === 'user'
          ? `## Q: ${msg.text}\n`
          : `${msg.text}\n\n---\n`
      ),
    ];
    await Share.share({
      title: `SciBloom Q&A - ${article.title}`,
      message: lines.join('\n'),
    });
  };

  const handleWatchAd = async () => {
    setAdLoading(true);
    setAdCountdown(5);
    const earned = await showRewardedAd((remaining) => setAdCountdown(remaining));
    setAdCountdown(null);
    if (earned) {
      // 楽観的に +1 回復
      setAiUsage(prev => prev ? { ...prev, canUse: true, remaining: prev.remaining === -1 ? -1 : prev.remaining + 1 } : prev);
      await addAdBonus();
      const updated = await getAiUsageInfo();
      setAiUsage(updated);
    }
    setAdLoading(false);
  };

  const handleAskAI = async () => {
    if (!aiQuestion.trim() || aiLoading) return;
    if (!aiUsage || !aiUsage.canUse) return;

    const question = aiQuestion.trim();
    setAiChat(prev => [...prev, { role: 'user', text: question }]);
    setAiQuestion('');
    setAiLoading(true);

    // 楽観的に残数を即時更新（UI がすぐ反映される）
    setAiUsage(prev => {
      if (!prev) return prev;
      const newUsed = prev.used + 1;
      const newRemaining = prev.limit === -1 ? -1 : Math.max(0, prev.limit - newUsed);
      const newCanUse = prev.limit === -1 || newUsed < prev.limit;
      return { ...prev, used: newUsed, remaining: newRemaining, canUse: newCanUse };
    });

    // DB にカウントを保存
    await incrementAiUsage();

    try {
      const answer = await askAboutPaper(question, article.title, article.body);
      setAiChat(prev => [...prev, { role: 'ai', text: answer }]);
    } catch {
      setAiChat(prev => [...prev, { role: 'ai', text: '申し訳ありません、エラーが発生しました。もう一度お試しください。' }]);
    }

    // AI 応答後にサーバーの値で正確に同期
    const synced = await getAiUsageInfo();
    setAiUsage(synced);
    setAiLoading(false);
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.container}>
        {article.imageUri && (
          <View style={styles.imageContainer}>
            <Image source={{ uri: article.imageUri }} style={styles.headerImage} resizeMode="cover" />
            <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
              <Text style={styles.backText}>← 戻る</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.content}>
          {!article.imageUri && (
            <TouchableOpacity style={styles.backButtonFlat} onPress={() => navigation.goBack()}>
              <Text style={styles.backTextFlat}>← 戻る</Text>
            </TouchableOpacity>
          )}

          <View style={styles.badgeRow}>
            {article.categories.map(cat => (
              <View key={cat} style={[styles.categoryBadge, { backgroundColor: CATEGORY_COLORS[cat] ?? '#888' }]}>
                <Text style={styles.categoryText}>{cat}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.title}>{article.title}</Text>

          <View style={styles.meta}>
            <Text style={styles.metaText}>{article.author}</Text>
            <Text style={[styles.metaSource, { color: CATEGORY_COLORS[article.categories[0]] ?? '#888' }]}>
              {article.source}  {article.year}
            </Text>
          </View>

          {/* いいね・保存ボタン */}
          <View style={styles.actionRow}>
            <TouchableOpacity style={[styles.actionButton, liked && styles.actionButtonActive]} onPress={handleLike} disabled={likeLoading}>
              <Text style={styles.actionIcon}>{liked ? '❤️' : '🤍'}</Text>
              <Text style={[styles.actionText, liked && styles.actionTextActive]}>いいね</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.actionButton, savedFolders.length > 0 && styles.actionButtonActive]} onPress={() => setShowSaveModal(true)}>
              <Text style={styles.actionIcon}>{savedFolders.length > 0 ? '🔖' : '📑'}</Text>
              <Text style={[styles.actionText, savedFolders.length > 0 && styles.actionTextActive]}>保存</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />
          <Text style={styles.summary}>{article.summary}</Text>
          <View style={styles.divider} />
          <Text style={styles.body}>{article.body}</Text>

          {/* AIチャットセクション */}
          <View style={styles.divider} />
          <View style={styles.aiHeader}>
            <AiIcon size={26} />
            <Text style={[styles.sectionTitle, { flex: 1 }]}>AIに質問・和訳依頼する</Text>
            {/* 残り回数バッジ */}
            {aiUsage && (
              aiUsage.remaining === -1
                ? <View style={styles.usageBadgeUnlimited}><Text style={styles.usageBadgeText}>無制限</Text></View>
                : <View style={[styles.usageBadge, aiUsage.remaining === 0 && styles.usageBadgeEmpty]}>
                    <Text style={[styles.usageBadgeText, aiUsage.remaining === 0 && styles.usageBadgeTextEmpty]}>
                      残り {aiUsage.remaining} 回
                    </Text>
                  </View>
            )}
            {aiChat.length > 0 && (
              <TouchableOpacity onPress={handleExportQA} style={[styles.exportButton, { marginLeft: 8 }]}>
                <Text style={styles.exportButtonText}>📄 保存</Text>
              </TouchableOpacity>
            )}
          </View>

          {aiChat.map((msg, i) => (
            <View
              key={i}
              style={[styles.chatBubble, msg.role === 'user' ? styles.chatUser : styles.chatAI]}
            >
              {msg.role === 'ai' && <Text style={styles.chatAILabel}>AI</Text>}
              <Text style={[styles.chatText, msg.role === 'user' && styles.chatTextUser]}>
                {msg.text}
              </Text>
            </View>
          ))}

          {aiLoading && (
            <View style={styles.chatAI}>
              <Text style={styles.chatAILabel}>AI</Text>
              <ActivityIndicator size="small" color="#2196F3" style={{ marginTop: 4 }} />
            </View>
          )}

          {/* Web広告モーダル（AdSense表示広告 + カウントダウン） */}
          <Modal visible={Platform.OS === 'web' && adLoading} transparent animationType="fade">
            <View style={styles.adOverlay}>
              <View style={styles.adOverlayCard}>
                <Text style={styles.adOverlayTitle}>広告を表示しています</Text>
                <WebAdBanner />
                <Text style={styles.adOverlayCountdown}>
                  {adCountdown !== null ? `${adCountdown}秒後に+1回追加されます` : '読み込み中...'}
                </Text>
              </View>
            </View>
          </Modal>

          {/* 制限到達時のペイウォール */}
          {aiUsage === null ? null /* 使用量ロード中は非表示 */
            : !aiUsage.canUse ? (
            <View style={styles.paywall}>
              <Text style={styles.paywallTitle}>本日の無料枠を使い切りました</Text>
              <Text style={styles.paywallDesc}>
                動画広告を見ると1回分追加できます。{'\n'}または有料プランで回数を増やせます。
              </Text>

              {/* 動画広告ボタン */}
              <TouchableOpacity
                style={[styles.adBtn, adLoading && styles.adBtnDisabled]}
                onPress={handleWatchAd}
                disabled={adLoading}
              >
                {adLoading ? (
                  <View style={styles.adBtnInner}>
                    <ActivityIndicator size="small" color="#fff" />
                    <Text style={styles.adBtnText}>
                      {adCountdown !== null ? `  広告再生中... ${adCountdown}秒` : '  広告を読み込み中...'}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.adBtnInner}>
                    <Text style={styles.adBtnIcon}>▶</Text>
                    <Text style={styles.adBtnText}>動画を見て+1回追加する</Text>
                  </View>
                )}
              </TouchableOpacity>

              <View style={styles.paywallDivider}>
                <View style={styles.paywallDividerLine} />
                <Text style={styles.paywallDividerText}>または</Text>
                <View style={styles.paywallDividerLine} />
              </View>

              <TouchableOpacity
                style={styles.paywallBtn}
                onPress={() => navigation.navigate('Subscription')}
              >
                <Text style={styles.paywallBtnText}>⭐ プランにアップグレード</Text>
              </TouchableOpacity>
              <Text style={styles.paywallReset}>無料枠は明日0時にリセットされます</Text>
            </View>
          ) : (
            <>
              <View style={styles.aiInputRow}>
                <TextInput
                  style={styles.aiInput}
                  placeholder="この論文について質問する..."
                  placeholderTextColor="#aaa"
                  value={aiQuestion}
                  onChangeText={setAiQuestion}
                  onSubmitEditing={handleAskAI}
                  returnKeyType="send"
                  multiline
                />
                <TouchableOpacity
                  style={[styles.aiSendButton, (!aiQuestion.trim() || aiLoading) && styles.aiSendButtonDisabled]}
                  onPress={handleAskAI}
                  disabled={!aiQuestion.trim() || aiLoading}
                >
                  <Text style={styles.aiSendText}>送信</Text>
                </TouchableOpacity>
              </View>

              {!aiLoading && (
                <View style={styles.aiSuggestions}>
                  {[
                    '全文を日本語に和訳して',
                    'アブストラクトを和訳して',
                    'この研究の目的は？',
                    '素人向けに説明して',
                    '課題・限界は？',
                    '重要な発見を箇条書きで',
                  ].map(q => (
                    <TouchableOpacity key={q} style={styles.suggestionChip} onPress={() => setAiQuestion(q)}>
                      <Text style={styles.suggestionText}>{q}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </>
          )}

          {/* コメントセクション */}
          <View style={styles.divider} />
          <Text style={styles.sectionTitle}>コメント（匿名）</Text>

          <View style={styles.commentInputRow}>
            <TextInput
              style={styles.commentInput}
              placeholder="コメントを入力..."
              placeholderTextColor="#aaa"
              value={newComment}
              onChangeText={setNewComment}
              multiline
            />
            <TouchableOpacity
              style={[styles.postButton, (!newComment.trim() || posting) && styles.postButtonDisabled]}
              onPress={handlePost}
              disabled={!newComment.trim() || posting}
            >
              {posting
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={styles.postButtonText}>投稿</Text>
              }
            </TouchableOpacity>
          </View>

          {loadingComments ? (
            <ActivityIndicator style={{ marginTop: 16 }} color="#2196F3" />
          ) : comments.length === 0 ? (
            <Text style={styles.noComments}>まだコメントはありません</Text>
          ) : (
            comments.map(c => (
              <View key={c.id} style={styles.commentCard}>
                <Text style={styles.commentContent}>{c.content}</Text>
                <Text style={styles.commentDate}>{formatDate(c.created_at)}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
      {/* 保存先フォルダ選択モーダル */}
      <Modal visible={showSaveModal} transparent animationType="slide">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowSaveModal(false)}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>フォルダに保存</Text>
            {folders.length === 0 ? (
              <Text style={styles.modalEmpty}>フォルダがありません。ライブラリから作成してください。</Text>
            ) : (
              folders.map(f => (
                <TouchableOpacity
                  key={f.id}
                  style={[styles.folderItem, savedFolders.includes(f.id) && styles.folderItemActive]}
                  onPress={() => handleSaveToFolder(f.id)}
                >
                  <Text style={[styles.folderItemText, savedFolders.includes(f.id) && styles.folderItemTextActive]}>
                    🔖 {f.name}
                  </Text>
                  {savedFolders.includes(f.id) && <Text style={styles.checkIcon}>✓</Text>}
                </TouchableOpacity>
              ))
            )}
            <TouchableOpacity style={styles.modalClose} onPress={() => setShowSaveModal(false)}>
              <Text style={styles.modalCloseText}>閉じる</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  imageContainer: { position: 'relative' },
  headerImage: { width: '100%', height: 240 },
  backButton: {
    position: 'absolute', top: 52, left: 20,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20,
  },
  backText: { fontSize: 14, color: '#fff', fontWeight: '600' },
  backButtonFlat: { marginBottom: 20 },
  backTextFlat: { fontSize: 16, color: '#2196F3' },
  content: { padding: 24, paddingTop: 20 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 14 },
  categoryBadge: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, marginRight: 6, marginBottom: 4 },
  categoryText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  title: { fontSize: 22, fontWeight: 'bold', color: '#1A1A1A', lineHeight: 30, marginBottom: 14 },
  meta: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  metaText: { fontSize: 13, color: '#888', flex: 1 },
  metaSource: { fontSize: 13, fontWeight: '600' },
  divider: { height: 1, backgroundColor: '#F0F0F0', marginVertical: 16 },
  summary: { fontSize: 16, color: '#333', lineHeight: 26, fontWeight: '500' },
  body: { fontSize: 15, color: '#444', lineHeight: 26 },
  sectionTitle: { fontSize: 17, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 14 },
  commentInputRow: { flexDirection: 'row', marginBottom: 16 },
  commentInput: {
    flex: 1, backgroundColor: '#F5F5F5', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 10, fontSize: 15,
    color: '#1A1A1A', marginRight: 8, minHeight: 44,
  },
  postButton: {
    backgroundColor: '#2196F3', borderRadius: 12,
    paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center',
  },
  postButtonDisabled: { opacity: 0.4 },
  postButtonText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  noComments: { fontSize: 14, color: '#aaa', textAlign: 'center', marginVertical: 16 },
  commentCard: {
    backgroundColor: '#F8F8F8', borderRadius: 12,
    padding: 14, marginBottom: 10,
  },
  commentContent: { fontSize: 15, color: '#333', lineHeight: 22 },
  commentDate: { fontSize: 12, color: '#aaa', marginTop: 6 },
  actionRow: { flexDirection: 'row', marginBottom: 4 },
  actionButton: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: '#DDD', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, marginRight: 10 },
  actionButtonActive: { borderColor: '#2196F3', backgroundColor: '#EEF6FF' },
  actionIcon: { fontSize: 16, marginRight: 6 },
  actionText: { fontSize: 14, color: '#888' },
  actionTextActive: { color: '#2196F3', fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 40 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 16 },
  modalEmpty: { fontSize: 14, color: '#aaa', textAlign: 'center', marginVertical: 16 },
  folderItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  folderItemActive: { backgroundColor: '#EEF6FF' },
  folderItemText: { fontSize: 16, color: '#333' },
  folderItemTextActive: { color: '#2196F3', fontWeight: '600' },
  checkIcon: { color: '#2196F3', fontWeight: 'bold', fontSize: 16 },
  modalClose: { marginTop: 16, alignItems: 'center', paddingVertical: 12 },
  modalCloseText: { color: '#888', fontSize: 15 },
  aiHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 8 },
  claudeBadge: { backgroundColor: '#D4A847', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  claudeBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  chatBubble: { borderRadius: 16, padding: 14, marginBottom: 10, maxWidth: '90%' },
  chatUser: { backgroundColor: '#2196F3', alignSelf: 'flex-end' },
  chatAI: { backgroundColor: '#F0F4FF', alignSelf: 'flex-start', borderWidth: 1, borderColor: '#DDEAFF' },
  chatAILabel: { fontSize: 11, fontWeight: '700', color: '#2196F3', marginBottom: 4 },
  chatText: { fontSize: 15, color: '#1A1A1A', lineHeight: 22 },
  chatTextUser: { color: '#fff' },
  aiInputRow: { flexDirection: 'row', marginTop: 12, gap: 8 },
  aiInput: {
    flex: 1, backgroundColor: '#F5F5F5', borderRadius: 14,
    paddingHorizontal: 16, paddingVertical: 12,
    fontSize: 15, color: '#1A1A1A', minHeight: 48,
  },
  aiSendButton: {
    backgroundColor: '#2196F3', borderRadius: 14,
    paddingHorizontal: 18, justifyContent: 'center', alignItems: 'center',
  },
  aiSendButtonDisabled: { opacity: 0.4 },
  aiSendText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  aiSuggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  suggestionChip: {
    backgroundColor: '#F0F4FF', borderRadius: 20, borderWidth: 1,
    borderColor: '#DDEAFF', paddingHorizontal: 14, paddingVertical: 8,
  },
  suggestionText: { fontSize: 13, color: '#2196F3' },
  usageBadge: { backgroundColor: '#EEF6FF', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: '#DDEAFF' },
  usageBadgeEmpty: { backgroundColor: '#FFF3F3', borderColor: '#FFCDD2' },
  usageBadgeUnlimited: { backgroundColor: '#F3E5F5', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: '#E1BEE7' },
  usageBadgeText: { fontSize: 12, color: '#2196F3', fontWeight: '700' },
  usageBadgeTextEmpty: { color: '#E53935' },
  paywall: {
    backgroundColor: '#FFF8E1', borderRadius: 16, padding: 20,
    alignItems: 'center', marginTop: 8, borderWidth: 1.5, borderColor: '#FFE082',
  },
  paywallTitle: { fontSize: 16, fontWeight: 'bold', color: '#F57C00', marginBottom: 8 },
  paywallDesc: { fontSize: 14, color: '#795548', textAlign: 'center', lineHeight: 20, marginBottom: 16 },
  adBtn: { backgroundColor: '#4CAF50', borderRadius: 12, paddingHorizontal: 24, paddingVertical: 14, width: '100%', alignItems: 'center' },
  adBtnDisabled: { opacity: 0.7 },
  adBtnInner: { flexDirection: 'row', alignItems: 'center' },
  adBtnIcon: { color: '#fff', fontSize: 14, marginRight: 8 },
  adBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  paywallDivider: { flexDirection: 'row', alignItems: 'center', width: '100%', marginVertical: 14 },
  paywallDividerLine: { flex: 1, height: 1, backgroundColor: '#FFE082' },
  paywallDividerText: { fontSize: 12, color: '#aaa', marginHorizontal: 10 },
  paywallBtn: { backgroundColor: '#FF9800', borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12, width: '100%', alignItems: 'center' },
  paywallBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  paywallReset: { fontSize: 12, color: '#aaa', marginTop: 12 },
  adOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center' },
  adOverlayCard: { backgroundColor: '#fff', borderRadius: 20, padding: 24, alignItems: 'center', gap: 16, width: 360 },
  adOverlayTitle: { fontSize: 16, fontWeight: '700', color: '#1A1A1A' },
  adOverlayCountdown: { fontSize: 14, color: '#2196F3', fontWeight: '600' },
  exportButton: {
    backgroundColor: '#F0F4FF', borderRadius: 20, borderWidth: 1,
    borderColor: '#DDEAFF', paddingHorizontal: 12, paddingVertical: 6,
  },
  exportButtonText: { fontSize: 13, color: '#2196F3', fontWeight: '600' },
});
