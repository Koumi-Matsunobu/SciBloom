import {
  StyleSheet, Text, View, FlatList, TouchableOpacity, TextInput,
  ActivityIndicator, KeyboardAvoidingView, Platform, Image, Modal, ScrollView,
} from 'react-native';
import { useState, useEffect, useRef, useCallback } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { supabase } from '../services/supabase';

type Props = NativeStackScreenProps<any, 'Chat'>;

type Message = {
  id: string;
  conversation_id: string;
  user_id: string;
  content: string;
  created_at: string;
  profiles: { display_name: string | null; username: string | null; avatar_url: string | null } | null;
};

type Member = {
  user_id: string;
  profiles: { display_name: string | null; username: string | null; avatar_url: string | null } | null;
};

export default function ChatScreen({ route, navigation }: Props) {
  const { conversationId, conversationName, isGroup } = route.params as { conversationId: string; conversationName: string; isGroup: boolean };

  const [userId, setUserId] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showMembers, setShowMembers] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !mounted) return;
      setUserId(user.id);
      await loadMessages();
      await loadMembers();
    };

    init();

    // リアルタイム受信
    const channel = supabase
      .channel(`chat-${conversationId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
        async (payload) => {
          // 送信者のプロフィールを取得して追加
          const newMsg = payload.new as { id: string; conversation_id: string; user_id: string; content: string; created_at: string };
          const { data: profile } = await supabase
            .from('profiles')
            .select('display_name, username, avatar_url')
            .eq('id', newMsg.user_id)
            .single();

          if (mounted) {
            setMessages(prev => {
              if (prev.some(m => m.id === newMsg.id)) return prev;
              return [...prev, { ...newMsg, profiles: profile ?? null }];
            });
          }
        }
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [conversationId]);

  const loadMessages = async () => {
    const { data } = await supabase
      .from('messages')
      .select('*, profiles(display_name, username, avatar_url)')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });
    setMessages((data ?? []) as unknown as Message[]);
    setLoading(false);
  };

  const loadMembers = async () => {
    const { data } = await supabase
      .from('conversation_members')
      .select('user_id, profiles(display_name, username, avatar_url)')
      .eq('conversation_id', conversationId);
    setMembers((data ?? []) as unknown as Member[]);
  };

  const handleSend = async () => {
    if (!newMessage.trim() || sending) return;
    setSending(true);
    const content = newMessage.trim();
    setNewMessage('');

    await supabase.from('messages').insert({
      conversation_id: conversationId,
      user_id: userId,
      content,
    });
    setSending(false);
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    const prefix = d.toDateString() !== now.toDateString()
      ? `${d.getMonth() + 1}/${d.getDate()} `
      : '';
    return `${prefix}${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const Avatar = ({ url, name, size = 36 }: { url: string | null; name: string; size?: number }) => {
    if (url) return <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#2196F3', justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: size * 0.4 }}>{name[0]?.toUpperCase() ?? '?'}</Text>
      </View>
    );
  };

  const renderMessage = ({ item, index }: { item: Message; index: number }) => {
    const isMine = item.user_id === userId;
    const profile = item.profiles;
    const name = profile?.display_name ?? profile?.username ?? '不明';
    const prev = messages[index - 1];
    const sameSenderAsPrev = prev?.user_id === item.user_id;
    const showHeader = !isMine && (!sameSenderAsPrev || new Date(item.created_at).getTime() - new Date(prev?.created_at ?? 0).getTime() > 5 * 60 * 1000);

    return (
      <View style={[styles.msgWrapper, isMine ? styles.msgWrapperMine : styles.msgWrapperTheirs]}>
        {!isMine && (
          <View style={styles.avatarCol}>
            {showHeader ? <Avatar url={profile?.avatar_url ?? null} name={name} size={32} /> : <View style={{ width: 32 }} />}
          </View>
        )}
        <View style={[styles.msgBubbleGroup, isMine && { alignItems: 'flex-end' }]}>
          {showHeader && !isMine && <Text style={styles.senderName}>{name}</Text>}
          <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
            <Text style={[styles.bubbleText, isMine && styles.bubbleTextMine]}>{item.content}</Text>
          </View>
          <Text style={styles.msgTime}>{formatTime(item.created_at)}</Text>
        </View>
      </View>
    );
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color="#2196F3" /></View>;
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={0}>
      <View style={styles.container}>
        {/* ヘッダー */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Text style={styles.backText}>←</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerCenter} onPress={() => isGroup && setShowMembers(true)} activeOpacity={isGroup ? 0.7 : 1}>
            <Text style={styles.headerName} numberOfLines={1}>{conversationName}</Text>
            {isGroup && <Text style={styles.headerSub}>グループ · {members.length}人　▾</Text>}
          </TouchableOpacity>
        </View>

        {/* メッセージ一覧 */}
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={i => i.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.msgList}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
          onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>まだメッセージがありません</Text>
              <Text style={styles.emptyHint}>最初のメッセージを送ってみましょう</Text>
            </View>
          }
        />

        {/* 入力エリア */}
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="メッセージを入力..."
            placeholderTextColor="#aaa"
            value={newMessage}
            onChangeText={setNewMessage}
            multiline
            onSubmitEditing={handleSend}
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!newMessage.trim() || sending) && styles.sendBtnDisabled]}
            onPress={handleSend}
            disabled={!newMessage.trim() || sending}
          >
            {sending
              ? <ActivityIndicator size="small" color="#fff" />
              : <Text style={styles.sendBtnText}>送信</Text>
            }
          </TouchableOpacity>
        </View>
      </View>

      {/* グループメンバー一覧モーダル */}
      <Modal visible={showMembers} transparent animationType="slide">
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setShowMembers(false)}>
          <TouchableOpacity style={styles.membersSheet} activeOpacity={1}>
            <Text style={styles.membersTitle}>メンバー ({members.length}人)</Text>
            <ScrollView>
              {members.map(m => {
                const p = m.profiles;
                const name = p?.display_name ?? p?.username ?? '不明';
                return (
                  <View key={m.user_id} style={styles.memberRow}>
                    <Avatar url={p?.avatar_url ?? null} name={name} size={40} />
                    <View style={{ marginLeft: 12 }}>
                      <Text style={styles.memberName}>{name}</Text>
                      {p?.username && p?.display_name && <Text style={styles.memberHandle}>@{p.username}</Text>}
                    </View>
                    {m.user_id === userId && <Text style={styles.meTag}>自分</Text>}
                  </View>
                );
              })}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingTop: Platform.OS === 'web' ? 20 : 60, paddingBottom: 14, paddingHorizontal: 16,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E0E0E0',
  },
  backBtn: { paddingRight: 12 },
  backText: { fontSize: 22, color: '#2196F3' },
  headerCenter: { flex: 1 },
  headerName: { fontSize: 18, fontWeight: 'bold', color: '#1A1A1A' },
  headerSub: { fontSize: 12, color: '#888', marginTop: 1 },
  msgList: { padding: 12, paddingBottom: 8 },
  msgWrapper: { flexDirection: 'row', marginBottom: 2, alignItems: 'flex-end' },
  msgWrapperMine: { justifyContent: 'flex-end' },
  msgWrapperTheirs: { justifyContent: 'flex-start' },
  avatarCol: { width: 36, marginRight: 8, alignItems: 'center' },
  msgBubbleGroup: { maxWidth: '75%' },
  senderName: { fontSize: 12, color: '#888', marginBottom: 3, marginLeft: 2 },
  bubble: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  bubbleMine: { backgroundColor: '#2196F3', borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: '#fff', borderBottomLeftRadius: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3, elevation: 1 },
  bubbleText: { fontSize: 15, color: '#1A1A1A', lineHeight: 20 },
  bubbleTextMine: { color: '#fff' },
  msgTime: { fontSize: 11, color: '#bbb', marginTop: 3, marginHorizontal: 4 },
  emptyContainer: { paddingTop: 80, alignItems: 'center' },
  emptyText: { fontSize: 15, color: '#aaa', marginBottom: 6 },
  emptyHint: { fontSize: 13, color: '#bbb' },
  inputRow: {
    flexDirection: 'row', padding: 10, paddingHorizontal: 12,
    backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#E8E8E8',
  },
  input: {
    flex: 1, backgroundColor: '#F5F5F5', borderRadius: 22,
    paddingHorizontal: 16, paddingVertical: 10, fontSize: 15,
    color: '#1A1A1A', marginRight: 8, maxHeight: 100,
  },
  sendBtn: { backgroundColor: '#2196F3', borderRadius: 22, paddingHorizontal: 18, justifyContent: 'center', alignItems: 'center', minWidth: 60 },
  sendBtnDisabled: { opacity: 0.4 },
  sendBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  membersSheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 48, maxHeight: '60%' },
  membersTitle: { fontSize: 18, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 16 },
  memberRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  memberName: { fontSize: 15, fontWeight: '600', color: '#1A1A1A' },
  memberHandle: { fontSize: 13, color: '#888' },
  meTag: { marginLeft: 'auto', fontSize: 12, color: '#2196F3', fontWeight: '600', backgroundColor: '#E3F2FD', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
});
