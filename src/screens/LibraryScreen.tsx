import { StyleSheet, Platform, Text, View, FlatList, TouchableOpacity, ActivityIndicator, TextInput, Alert, Modal } from 'react-native';
import { useState, useEffect } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { supabase } from '../services/supabase';
import { CATEGORY_COLORS } from '../data/articles';

type Props = NativeStackScreenProps<RootStackParamList, 'Library'>;

type Folder = { id: string; name: string };
type SavedArticle = { id: string; article_id: string; article_data: any };

export default function LibraryScreen({ navigation }: Props) {
  const [tab, setTab] = useState<'liked' | 'saved'>('liked');
  const [folders, setFolders] = useState<Folder[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [liked, setLiked] = useState<any[]>([]);
  const [saved, setSaved] = useState<SavedArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [newFolderName, setNewFolderName] = useState('');
  const [showFolderModal, setShowFolderModal] = useState(false);

  useEffect(() => { load(); }, []);

  const load = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [likesRes, foldersRes] = await Promise.all([
      supabase.from('likes').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('folders').select('*').eq('user_id', user.id).order('created_at', { ascending: true }),
    ]);

    setLiked(likesRes.data ?? []);
    setFolders(foldersRes.data ?? []);
    if (foldersRes.data?.[0]) {
      setSelectedFolder(foldersRes.data[0].id);
      loadSaved(foldersRes.data[0].id, user.id);
    }
    setLoading(false);
  };

  const loadSaved = async (folderId: string, userId?: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    const uid = userId ?? user?.id;
    if (!uid) return;
    const { data } = await supabase.from('saved_articles').select('*').eq('user_id', uid).eq('folder_id', folderId).order('created_at', { ascending: false });
    setSaved(data ?? []);
  };

  const createFolder = async () => {
    if (!newFolderName.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase.from('folders').insert({ user_id: user.id, name: newFolderName.trim() }).select().single();
    if (data) {
      setFolders(prev => [...prev, data]);
      setSelectedFolder(data.id);
      loadSaved(data.id);
    }
    setNewFolderName('');
    setShowFolderModal(false);
  };

  const navigateToArticle = (articleData: any) => {
    navigation.navigate('Detail', { article: articleData });
  };

  const renderArticle = (item: any) => {
    const data = item.article_data ?? item;
    const categories = data.categories ?? [];
    return (
      <TouchableOpacity style={styles.card} onPress={() => navigateToArticle(data)} activeOpacity={0.8}>
        <View style={styles.badgeRow}>
          {categories.slice(0, 2).map((cat: string) => (
            <View key={cat} style={[styles.badge, { backgroundColor: CATEGORY_COLORS[cat] ?? '#888' }]}>
              <Text style={styles.badgeText}>{cat}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.cardTitle} numberOfLines={2}>{data.title}</Text>
        <Text style={styles.cardAuthor}>{data.author}</Text>
      </TouchableOpacity>
    );
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color="#2196F3" /></View>;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← 戻る</Text>
        </TouchableOpacity>
        <Text style={styles.title}>ライブラリ</Text>
        <View style={styles.tabs}>
          <TouchableOpacity style={[styles.tab, tab === 'liked' && styles.tabActive]} onPress={() => setTab('liked')}>
            <Text style={[styles.tabText, tab === 'liked' && styles.tabTextActive]}>❤️ いいね</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.tab, tab === 'saved' && styles.tabActive]} onPress={() => setTab('saved')}>
            <Text style={[styles.tabText, tab === 'saved' && styles.tabTextActive]}>🔖 保存</Text>
          </TouchableOpacity>
        </View>
      </View>

      {tab === 'liked' ? (
        <FlatList
          data={liked}
          keyExtractor={i => i.id}
          renderItem={({ item }) => renderArticle(item)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.empty}>いいねした記事はありません</Text>}
        />
      ) : (
        <View style={{ flex: 1 }}>
          {/* フォルダタブ */}
          <View style={styles.folderRow}>
            <FlatList
              horizontal
              data={folders}
              keyExtractor={f => f.id}
              showsHorizontalScrollIndicator={false}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.folderChip, selectedFolder === item.id && styles.folderChipActive]}
                  onPress={() => { setSelectedFolder(item.id); loadSaved(item.id); }}
                >
                  <Text style={[styles.folderChipText, selectedFolder === item.id && styles.folderChipTextActive]}>
                    {item.name}
                  </Text>
                </TouchableOpacity>
              )}
            />
            <TouchableOpacity style={styles.addFolderBtn} onPress={() => setShowFolderModal(true)}>
              <Text style={styles.addFolderText}>＋</Text>
            </TouchableOpacity>
          </View>

          <FlatList
            data={saved}
            keyExtractor={i => i.id}
            renderItem={({ item }) => renderArticle(item)}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <Text style={styles.empty}>
                {folders.length === 0 ? 'フォルダを作成してください' : 'このフォルダに保存された記事はありません'}
              </Text>
            }
          />
        </View>
      )}

      {/* フォルダ作成モーダル */}
      <Modal visible={showFolderModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>新しいフォルダ</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="フォルダ名"
              placeholderTextColor="#aaa"
              value={newFolderName}
              onChangeText={setNewFolderName}
              autoFocus
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setShowFolderModal(false)}>
                <Text style={styles.modalCancelText}>キャンセル</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalCreate} onPress={createFolder}>
                <Text style={styles.modalCreateText}>作成</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingTop: Platform.OS === 'web' ? 20 : 60, paddingBottom: 12, paddingHorizontal: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E0E0E0' },
  backText: { fontSize: 16, color: '#2196F3', marginBottom: 8 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 12 },
  tabs: { flexDirection: 'row' },
  tab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: '#2196F3' },
  tabText: { fontSize: 15, color: '#888' },
  tabTextActive: { color: '#2196F3', fontWeight: '700' },
  folderRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  folderChip: { borderWidth: 1.5, borderColor: '#DDD', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6, marginRight: 8, backgroundColor: '#fff' },
  folderChipActive: { backgroundColor: '#2196F3', borderColor: '#2196F3' },
  folderChipText: { fontSize: 13, color: '#555' },
  folderChipTextActive: { color: '#fff', fontWeight: '600' },
  addFolderBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#2196F3', justifyContent: 'center', alignItems: 'center' },
  addFolderText: { color: '#fff', fontSize: 20, lineHeight: 22 },
  list: { padding: 16, paddingBottom: 32 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  badgeRow: { flexDirection: 'row', marginBottom: 8 },
  badge: { borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3, marginRight: 6 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  cardTitle: { fontSize: 15, fontWeight: 'bold', color: '#1A1A1A', lineHeight: 20, marginBottom: 4 },
  cardAuthor: { fontSize: 12, color: '#888' },
  empty: { textAlign: 'center', color: '#aaa', marginTop: 40, fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  modal: { backgroundColor: '#fff', borderRadius: 16, padding: 24, width: '80%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 16 },
  modalInput: { backgroundColor: '#F5F5F5', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#1A1A1A', marginBottom: 16 },
  modalButtons: { flexDirection: 'row', justifyContent: 'flex-end' },
  modalCancel: { paddingHorizontal: 16, paddingVertical: 10, marginRight: 8 },
  modalCancelText: { color: '#888', fontSize: 15 },
  modalCreate: { backgroundColor: '#2196F3', borderRadius: 10, paddingHorizontal: 20, paddingVertical: 10 },
  modalCreateText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
