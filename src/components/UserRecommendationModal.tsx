import { StyleSheet, Text, View, Modal, TouchableOpacity, FlatList, Image, ActivityIndicator } from 'react-native';
import { useState, useEffect } from 'react';
import { supabase } from '../services/supabase';
import { CATEGORY_COLORS } from '../data/articles';

type RecommendedUser = {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
  interests: string[];
  commonInterests: string[];
};

type Props = {
  onNavigateToProfile: (userId: string) => void;
};

export default function UserRecommendationModal({ onNavigateToProfile }: Props) {
  const [visible, setVisible] = useState(false);
  const [users, setUsers] = useState<RecommendedUser[]>([]);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState('');

  useEffect(() => { check(); }, []);

  const check = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const { data: myProfile } = await supabase.from('profiles').select('interests').eq('id', user.id).single();
    if (!myProfile?.interests?.length) return;

    const myInterests: string[] = myProfile.interests;

    const [allProfilesRes, seenRes, followingRes] = await Promise.all([
      supabase.from('profiles').select('id, display_name, username, avatar_url, interests').neq('id', user.id),
      supabase.from('seen_recommendations').select('recommended_user_id').eq('user_id', user.id),
      supabase.from('follows').select('following_id').eq('follower_id', user.id),
    ]);

    const seenIds = new Set((seenRes.data ?? []).map((s: any) => s.recommended_user_id));
    const followingIds = new Set((followingRes.data ?? []).map((f: any) => f.following_id));
    setFollowing(followingIds);

    const recommended = (allProfilesRes.data ?? [])
      .filter(p => !seenIds.has(p.id) && p.interests?.length)
      .map(p => {
        const common = (p.interests ?? []).filter((i: string) => myInterests.includes(i));
        return { ...p, commonInterests: common };
      })
      .filter(p => p.commonInterests.length >= 2)
      .sort((a, b) => b.commonInterests.length - a.commonInterests.length)
      .slice(0, 5);

    if (recommended.length > 0) {
      setUsers(recommended);
      setVisible(true);
    }
  };

  const handleFollow = async (targetId: string) => {
    await supabase.from('follows').insert({ follower_id: userId, following_id: targetId });
    setFollowing(prev => new Set([...prev, targetId]));
  };

  const handleDismiss = async () => {
    // 全員を既読にマーク
    await Promise.all(users.map(u =>
      supabase.from('seen_recommendations').insert({ user_id: userId, recommended_user_id: u.id }).select()
    ));
    setVisible(false);
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.title}>🎯 おすすめのユーザー</Text>
          <Text style={styles.subtitle}>共通の興味が2つ以上あるユーザーです</Text>

          <FlatList
            data={users}
            keyExtractor={i => i.id}
            scrollEnabled={false}
            renderItem={({ item }) => {
              const name = item.display_name ?? item.username ?? '匿名';
              const isFollowing = following.has(item.id);
              return (
                <View style={styles.userRow}>
                  <TouchableOpacity
                    style={styles.userInfo}
                    onPress={() => { setVisible(false); onNavigateToProfile(item.id); }}
                  >
                    {item.avatar_url ? (
                      <Image source={{ uri: item.avatar_url }} style={styles.avatar} />
                    ) : (
                      <View style={styles.avatarPlaceholder}>
                        <Text style={styles.avatarInitial}>{name[0]?.toUpperCase()}</Text>
                      </View>
                    )}
                    <View style={styles.userText}>
                      <Text style={styles.userName}>{name}</Text>
                      <View style={styles.commonRow}>
                        {item.commonInterests.map(i => (
                          <View key={i} style={[styles.commonChip, { backgroundColor: CATEGORY_COLORS[i] ?? '#888' }]}>
                            <Text style={styles.commonChipText}>{i}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.followBtn, isFollowing && styles.followingBtn]}
                    onPress={() => !isFollowing && handleFollow(item.id)}
                    disabled={isFollowing}
                  >
                    <Text style={[styles.followBtnText, isFollowing && styles.followingBtnText]}>
                      {isFollowing ? '✓' : 'フォロー'}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            }}
          />

          <TouchableOpacity style={styles.dismissBtn} onPress={handleDismiss}>
            <Text style={styles.dismissText}>閉じる</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modal: { backgroundColor: '#fff', borderRadius: 20, padding: 24, width: '100%', maxWidth: 400 },
  title: { fontSize: 20, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 4 },
  subtitle: { fontSize: 13, color: '#888', marginBottom: 20 },
  userRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  userInfo: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 44, height: 44, borderRadius: 22, marginRight: 12 },
  avatarPlaceholder: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#2196F3', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarInitial: { color: '#fff', fontWeight: 'bold', fontSize: 18 },
  userText: { flex: 1 },
  userName: { fontSize: 15, fontWeight: '600', color: '#1A1A1A', marginBottom: 4 },
  commonRow: { flexDirection: 'row', flexWrap: 'wrap' },
  commonChip: { borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2, marginRight: 4, marginBottom: 2 },
  commonChipText: { color: '#fff', fontSize: 10, fontWeight: '600' },
  followBtn: { backgroundColor: '#2196F3', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7 },
  followingBtn: { backgroundColor: '#E8F5E9', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7 },
  followBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  followingBtnText: { color: '#4CAF50', fontWeight: '700', fontSize: 13 },
  dismissBtn: { marginTop: 20, alignItems: 'center', paddingVertical: 12 },
  dismissText: { color: '#888', fontSize: 15 },
});
