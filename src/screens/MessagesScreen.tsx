import {
  StyleSheet, Platform, Text, View, FlatList, TouchableOpacity, TextInput,
  ActivityIndicator, Modal, ScrollView, Image, Alert,
} from 'react-native';
import { useState, useEffect, useCallback } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { RootStackParamList } from '../../App';
import { supabase } from '../services/supabase';

type Props = NativeStackScreenProps<RootStackParamList, 'Messages'>;

type ConversationRow = {
  id: string;
  type: 'direct' | 'group';
  name: string | null;
  created_by: string;
  created_at: string;
};

type MemberRow = {
  conversation_id: string;
  user_id: string;
  profiles: { display_name: string | null; username: string | null; avatar_url: string | null } | null;
};

type LastMsg = {
  conversation_id: string;
  content: string;
  created_at: string;
};

type Conversation = {
  id: string;
  type: 'direct' | 'group';
  displayName: string;
  avatarUrl: string | null;
  lastMessage: string;
  lastMessageAt: string;
  isGroup: boolean;
  memberCount: number;
};

type Profile = {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
};

export default function MessagesScreen({ navigation }: Props) {
  const [userId, setUserId] = useState('');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  // 新規DM
  const [showDMModal, setShowDMModal] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [searchingUser, setSearchingUser] = useState(false);

  // グループ作成
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupMemberSearch, setGroupMemberSearch] = useState('');
  const [groupSearchResults, setGroupSearchResults] = useState<Profile[]>([]);
  const [groupMembers, setGroupMembers] = useState<Profile[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

  // 新規作成メニュー
  const [showNewMenu, setShowNewMenu] = useState(false);

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }
    setUserId(user.id);

    const { data: myMemberships } = await supabase
      .from('conversation_members')
      .select('conversation_id')
      .eq('user_id', user.id);

    const convIds = (myMemberships ?? []).map((r: { conversation_id: string }) => r.conversation_id);
    if (convIds.length === 0) { setConversations([]); setLoading(false); return; }

    const [convsRes, membersRes, msgsRes] = await Promise.all([
      supabase.from('conversations').select('*').in('id', convIds),
      supabase.from('conversation_members')
        .select('conversation_id, user_id, profiles(display_name, username, avatar_url)')
        .in('conversation_id', convIds),
      supabase.from('messages')
        .select('conversation_id, content, created_at')
        .in('conversation_id', convIds)
        .order('created_at', { ascending: false }),
    ]);

    const convRows: ConversationRow[] = convsRes.data ?? [];
    const memberRows: MemberRow[] = (membersRes.data ?? []) as unknown as MemberRow[];
    const msgRows: LastMsg[] = msgsRes.data ?? [];

    // conversation_id → last message
    const lastMsgMap = new Map<string, LastMsg>();
    for (const m of msgRows) {
      if (!lastMsgMap.has(m.conversation_id)) lastMsgMap.set(m.conversation_id, m);
    }

    // conversation_id → members
    const membersMap = new Map<string, MemberRow[]>();
    for (const m of memberRows) {
      const arr = membersMap.get(m.conversation_id) ?? [];
      arr.push(m);
      membersMap.set(m.conversation_id, arr);
    }

    const built: Conversation[] = convRows.map(conv => {
      const members = membersMap.get(conv.id) ?? [];
      const lastMsg = lastMsgMap.get(conv.id);
      const memberCount = members.length;

      let displayName = conv.name ?? 'グループ';
      let avatarUrl: string | null = null;

      if (conv.type === 'direct') {
        const other = members.find(m => m.user_id !== user.id);
        const p = other?.profiles;
        displayName = p?.display_name ?? p?.username ?? '不明なユーザー';
        avatarUrl = p?.avatar_url ?? null;
      }

      return {
        id: conv.id,
        type: conv.type,
        displayName,
        avatarUrl,
        lastMessage: lastMsg?.content ?? 'まだメッセージがありません',
        lastMessageAt: lastMsg?.created_at ?? conv.created_at,
        isGroup: conv.type === 'group',
        memberCount,
      };
    });

    built.sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
    setConversations(built);
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const searchUsers = async (q: string, setter: (r: Profile[]) => void, loadingSetter: (b: boolean) => void) => {
    if (!q.trim()) { setter([]); return; }
    loadingSetter(true);
    const { data } = await supabase
      .from('profiles')
      .select('id, display_name, username, avatar_url')
      .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
      .neq('id', userId)
      .limit(15);
    setter((data ?? []) as Profile[]);
    loadingSetter(false);
  };

  const findOrCreateDM = async (targetUser: Profile) => {
    // 既存DMを探す
    const { data: mine } = await supabase.from('conversation_members').select('conversation_id').eq('user_id', userId);
    const { data: theirs } = await supabase.from('conversation_members').select('conversation_id').eq('user_id', targetUser.id);

    const mySet = new Set((mine ?? []).map((r: { conversation_id: string }) => r.conversation_id));
    const shared = (theirs ?? []).filter((r: { conversation_id: string }) => mySet.has(r.conversation_id)).map((r: { conversation_id: string }) => r.conversation_id);

    if (shared.length > 0) {
      const { data: existing } = await supabase.from('conversations').select('*').in('id', shared).eq('type', 'direct').limit(1).single();
      if (existing) {
        const name = targetUser.display_name ?? targetUser.username ?? '不明なユーザー';
        setShowDMModal(false);
        setUserSearch('');
        setSearchResults([]);
        navigation.navigate('Chat', { conversationId: existing.id, conversationName: name, isGroup: false });
        return;
      }
    }

    // 新規DM作成
    const { data: newConv, error } = await supabase.from('conversations').insert({ type: 'direct', created_by: userId }).select().single();
    if (error || !newConv) { Alert.alert('エラー', 'DMの作成に失敗しました'); return; }

    await supabase.from('conversation_members').insert([
      { conversation_id: newConv.id, user_id: userId },
      { conversation_id: newConv.id, user_id: targetUser.id },
    ]);

    const name = targetUser.display_name ?? targetUser.username ?? '不明なユーザー';
    setShowDMModal(false);
    setUserSearch('');
    setSearchResults([]);
    navigation.navigate('Chat', { conversationId: newConv.id, conversationName: name, isGroup: false });
  };

  const handleCreateGroup = async () => {
    if (!groupName.trim()) return;
    setCreatingGroup(true);

    const { data: newConv, error } = await supabase.from('conversations').insert({
      type: 'group',
      name: groupName.trim(),
      created_by: userId,
    }).select().single();

    if (error || !newConv) { Alert.alert('エラー', 'グループの作成に失敗しました'); setCreatingGroup(false); return; }

    const members = [
      { conversation_id: newConv.id, user_id: userId },
      ...groupMembers.map(m => ({ conversation_id: newConv.id, user_id: m.id })),
    ];
    await supabase.from('conversation_members').insert(members);

    setShowGroupModal(false);
    setGroupName('');
    setGroupMembers([]);
    setGroupMemberSearch('');
    setCreatingGroup(false);
    navigation.navigate('Chat', { conversationId: newConv.id, conversationName: groupName.trim(), isGroup: true });
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) {
      return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    return `${d.getMonth() + 1}/${d.getDate()}`;
  };

  const Avatar = ({ url, name, size = 48, group = false }: { url: string | null; name: string; size?: number; group?: boolean }) => {
    const radius = size / 2;
    if (url) return <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: radius }} />;
    return (
      <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: group ? '#9C27B0' : '#2196F3', justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: size * 0.38 }}>{group ? '#' : (name[0]?.toUpperCase() ?? '?')}</Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← 戻る</Text>
        </TouchableOpacity>
        <View style={styles.headerRow}>
          <Text style={styles.title}>メッセージ</Text>
          <TouchableOpacity style={styles.newBtn} onPress={() => setShowNewMenu(true)}>
            <Text style={styles.newBtnText}>＋</Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? <ActivityIndicator style={{ marginTop: 40 }} color="#2196F3" /> : (
        <FlatList
          data={conversations}
          keyExtractor={i => i.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.row}
              onPress={() => navigation.navigate('Chat', { conversationId: item.id, conversationName: item.displayName, isGroup: item.isGroup })}
              activeOpacity={0.75}
            >
              <Avatar url={item.avatarUrl} name={item.displayName} group={item.isGroup} />
              <View style={styles.rowBody}>
                <View style={styles.rowTop}>
                  <Text style={styles.rowName} numberOfLines={1}>{item.displayName}</Text>
                  <Text style={styles.rowTime}>{formatTime(item.lastMessageAt)}</Text>
                </View>
                <View style={styles.rowBottom}>
                  {item.isGroup && <Text style={styles.groupTag}>グループ · {item.memberCount}人　</Text>}
                  <Text style={styles.rowLastMsg} numberOfLines={1}>{item.lastMessage}</Text>
                </View>
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>まだメッセージがありません</Text>
              <Text style={styles.emptyHint}>右上の ＋ からDMやグループを始めましょう</Text>
            </View>
          }
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}

      {/* 新規作成メニュー */}
      <Modal visible={showNewMenu} transparent animationType="fade">
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setShowNewMenu(false)}>
          <View style={styles.menuSheet}>
            <TouchableOpacity style={styles.menuItem} onPress={() => { setShowNewMenu(false); setShowDMModal(true); }}>
              <Text style={styles.menuIcon}>💬</Text>
              <View>
                <Text style={styles.menuLabel}>新規DM</Text>
                <Text style={styles.menuDesc}>1対1のダイレクトメッセージ</Text>
              </View>
            </TouchableOpacity>
            <View style={styles.menuDivider} />
            <TouchableOpacity style={styles.menuItem} onPress={() => { setShowNewMenu(false); setShowGroupModal(true); }}>
              <Text style={styles.menuIcon}>👥</Text>
              <View>
                <Text style={styles.menuLabel}>グループ作成</Text>
                <Text style={styles.menuDesc}>複数人でのグループチャット</Text>
              </View>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* 新規DMモーダル */}
      <Modal visible={showDMModal} transparent animationType="slide">
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => { setShowDMModal(false); setUserSearch(''); setSearchResults([]); }}>
          <TouchableOpacity style={styles.sheet} activeOpacity={1}>
            <Text style={styles.sheetTitle}>新規DM</Text>
            <View style={styles.searchBar}>
              <TextInput
                style={styles.searchInput}
                placeholder="ユーザー名で検索..."
                placeholderTextColor="#aaa"
                value={userSearch}
                onChangeText={q => { setUserSearch(q); searchUsers(q, setSearchResults, setSearchingUser); }}
                autoFocus
              />
              {searchingUser && <ActivityIndicator size="small" color="#2196F3" />}
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 320 }}>
              {searchResults.map(u => (
                <TouchableOpacity key={u.id} style={styles.userRow} onPress={() => findOrCreateDM(u)}>
                  <Avatar url={u.avatar_url} name={u.display_name ?? u.username ?? '?'} size={40} />
                  <View style={{ marginLeft: 12 }}>
                    <Text style={styles.userName}>{u.display_name ?? u.username ?? '不明'}</Text>
                    {u.username && u.display_name && <Text style={styles.userHandle}>@{u.username}</Text>}
                  </View>
                </TouchableOpacity>
              ))}
              {userSearch.length > 0 && !searchingUser && searchResults.length === 0 && (
                <Text style={styles.noResult}>ユーザーが見つかりません</Text>
              )}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* グループ作成モーダル */}
      <Modal visible={showGroupModal} transparent animationType="slide">
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => { setShowGroupModal(false); setGroupName(''); setGroupMembers([]); setGroupMemberSearch(''); }}>
          <TouchableOpacity style={styles.sheet} activeOpacity={1}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.sheetTitle}>グループ作成</Text>
              <TextInput
                style={styles.input}
                placeholder="グループ名（必須）"
                placeholderTextColor="#aaa"
                value={groupName}
                onChangeText={setGroupName}
              />
              <Text style={styles.sheetLabel}>メンバーを追加</Text>
              <View style={styles.searchBar}>
                <TextInput
                  style={styles.searchInput}
                  placeholder="ユーザー名で検索..."
                  placeholderTextColor="#aaa"
                  value={groupMemberSearch}
                  onChangeText={q => { setGroupMemberSearch(q); searchUsers(q, setGroupSearchResults, () => {}); }}
                />
              </View>
              {groupSearchResults.length > 0 && (
                <View style={styles.suggestList}>
                  {groupSearchResults.filter(u => !groupMembers.some(m => m.id === u.id)).map(u => (
                    <TouchableOpacity key={u.id} style={styles.userRow} onPress={() => {
                      setGroupMembers(prev => [...prev, u]);
                      setGroupMemberSearch('');
                      setGroupSearchResults([]);
                    }}>
                      <Avatar url={u.avatar_url} name={u.display_name ?? u.username ?? '?'} size={36} />
                      <Text style={[styles.userName, { marginLeft: 10 }]}>{u.display_name ?? u.username ?? '不明'}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              {groupMembers.length > 0 && (
                <View style={styles.memberChips}>
                  {groupMembers.map(m => (
                    <TouchableOpacity key={m.id} style={styles.memberChip} onPress={() => setGroupMembers(prev => prev.filter(x => x.id !== m.id))}>
                      <Text style={styles.memberChipText}>{m.display_name ?? m.username ?? '不明'} ✕</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              <TouchableOpacity
                style={[styles.createBtn, (!groupName.trim() || creatingGroup) && styles.createBtnDisabled]}
                onPress={handleCreateGroup}
                disabled={!groupName.trim() || creatingGroup}
              >
                {creatingGroup ? <ActivityIndicator color="#fff" /> : <Text style={styles.createBtnText}>グループを作成</Text>}
              </TouchableOpacity>
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: { paddingTop: Platform.OS === 'web' ? 20 : 60, paddingBottom: 16, paddingHorizontal: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E0E0E0' },
  backText: { fontSize: 16, color: '#2196F3', marginBottom: 8 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1A1A1A' },
  newBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#2196F3', justifyContent: 'center', alignItems: 'center' },
  newBtnText: { color: '#fff', fontSize: 22, lineHeight: 26, fontWeight: '300' },
  list: { paddingVertical: 8, paddingBottom: 32 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14 },
  rowBody: { flex: 1, marginLeft: 14 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 },
  rowName: { fontSize: 16, fontWeight: '600', color: '#1A1A1A', flex: 1, marginRight: 8 },
  rowTime: { fontSize: 12, color: '#aaa' },
  rowBottom: { flexDirection: 'row', alignItems: 'center' },
  groupTag: { fontSize: 12, color: '#9C27B0', fontWeight: '600' },
  rowLastMsg: { fontSize: 14, color: '#888', flex: 1 },
  separator: { height: 1, backgroundColor: '#F0F0F0', marginLeft: 82 },
  emptyContainer: { paddingTop: 80, alignItems: 'center' },
  emptyText: { fontSize: 16, color: '#aaa', marginBottom: 8 },
  emptyHint: { fontSize: 13, color: '#bbb' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  menuSheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingVertical: 8, paddingBottom: 40 },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 16 },
  menuIcon: { fontSize: 24, marginRight: 16 },
  menuLabel: { fontSize: 16, fontWeight: '600', color: '#1A1A1A' },
  menuDesc: { fontSize: 13, color: '#888', marginTop: 2 },
  menuDivider: { height: 1, backgroundColor: '#F0F0F0', marginHorizontal: 24 },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 48, maxHeight: '85%' },
  sheetTitle: { fontSize: 20, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 16 },
  sheetLabel: { fontSize: 13, fontWeight: '600', color: '#555', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8, marginTop: 8 },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F5F5F5', borderRadius: 12, paddingHorizontal: 14, marginBottom: 8 },
  searchInput: { flex: 1, fontSize: 15, color: '#1A1A1A', paddingVertical: 12 },
  input: { backgroundColor: '#F5F5F5', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, fontSize: 15, color: '#1A1A1A', marginBottom: 12 },
  userRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4 },
  userName: { fontSize: 15, fontWeight: '600', color: '#1A1A1A' },
  userHandle: { fontSize: 13, color: '#888' },
  noResult: { textAlign: 'center', color: '#aaa', paddingVertical: 20, fontSize: 14 },
  suggestList: { borderRadius: 12, backgroundColor: '#F9F9F9', paddingHorizontal: 12, marginBottom: 8 },
  memberChips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16 },
  memberChip: { backgroundColor: '#E3F2FD', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, margin: 4 },
  memberChipText: { color: '#2196F3', fontSize: 13, fontWeight: '600' },
  createBtn: { backgroundColor: '#2196F3', borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  createBtnDisabled: { opacity: 0.4 },
  createBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
