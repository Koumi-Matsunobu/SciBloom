import { StyleSheet, Platform, Text, View, FlatList, TouchableOpacity, ActivityIndicator, Image, Modal, ScrollView } from 'react-native';
import { useState, useEffect } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { supabase } from '../services/supabase';
import { CATEGORY_COLORS } from '../data/articles';

type Props = NativeStackScreenProps<RootStackParamList, 'UserProfile'>;
type UserRow = { id: string; display_name: string | null; username: string | null; avatar_url: string | null };

export default function UserProfileScreen({ route, navigation }: Props) {
  const { userId } = route.params;
  const [profile, setProfile] = useState<any>(null);
  const [liked, setLiked] = useState<any[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [followList, setFollowList] = useState<UserRow[]>([]);
  const [followListType, setFollowListType] = useState<'followers' | 'following'>('followers');
  const [showFollowList, setShowFollowList] = useState(false);
  const [followListLoading, setFollowListLoading] = useState(false);

  useEffect(() => { load(); }, []);

  const load = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const uid = session?.user?.id ?? null;
    setCurrentUserId(uid);

    const [profileRes, likedRes, followersRes, followingRes, isFollowingRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).single(),
      supabase.from('likes').select('id, article_data, created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(10),
      supabase.from('follows').select('id', { count: 'exact' }).eq('following_id', userId),
      supabase.from('follows').select('id', { count: 'exact' }).eq('follower_id', userId),
      uid ? supabase.from('follows').select('id').eq('follower_id', uid).eq('following_id', userId).single() : Promise.resolve({ data: null }),
    ]);

    setProfile(profileRes.data);
    setLiked(likedRes.data ?? []);
    setFollowerCount(followersRes.count ?? 0);
    setFollowingCount(followingRes.count ?? 0);
    setIsFollowing(!!isFollowingRes.data);
    setLoading(false);
  };

  const openFollowList = async (type: 'followers' | 'following') => {
    setFollowListType(type);
    setShowFollowList(true);
    setFollowListLoading(true);
    let ids: string[] = [];
    if (type === 'followers') {
      const { data } = await supabase.from('follows').select('follower_id').eq('following_id', userId);
      ids = (data ?? []).map((r: any) => r.follower_id);
    } else {
      const { data } = await supabase.from('follows').select('following_id').eq('follower_id', userId);
      ids = (data ?? []).map((r: any) => r.following_id);
    }
    if (ids.length > 0) {
      const { data } = await supabase.from('profiles').select('id, display_name, username, avatar_url').in('id', ids);
      setFollowList((data ?? []) as UserRow[]);
    } else {
      setFollowList([]);
    }
    setFollowListLoading(false);
  };

  const handleFollow = async () => {
    if (!currentUserId) return;
    if (isFollowing) {
      await supabase.from('follows').delete().eq('follower_id', currentUserId).eq('following_id', userId);
      setIsFollowing(false);
      setFollowerCount(c => c - 1);
    } else {
      await supabase.from('follows').insert({ follower_id: currentUserId, following_id: userId });
      setIsFollowing(true);
      setFollowerCount(c => c + 1);
      const { data: me } = await supabase.from('profiles').select('display_name, username').eq('id', currentUserId).single();
      const myName = me?.display_name ?? me?.username ?? 'ユーザー';
      await supabase.from('notifications').insert({
        user_id: userId,
        actor_id: currentUserId,
        type: 'new_follower',
        message: `${myName}さんがあなたをフォローしました`,
        read: false,
      });
    }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color="#2196F3" /></View>;

  return (
    <View style={styles.container}>
      <FlatList
        data={liked}
        keyExtractor={i => i.id}
        ListHeaderComponent={() => (
          <View>
            <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
              <Text style={styles.backText}>← 戻る</Text>
            </TouchableOpacity>

            <View style={styles.profileSection}>
              {profile?.avatar_url ? (
                <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarInitial}>
                    {(profile?.display_name ?? profile?.username ?? '?')[0].toUpperCase()}
                  </Text>
                </View>
              )}
              <Text style={styles.displayName}>{profile?.display_name ?? profile?.username ?? '匿名'}</Text>
              {profile?.username && <Text style={styles.username}>@{profile.username}</Text>}

              <View style={styles.infoBlock}>
                {profile?.institution && (
                  <Text style={styles.infoText}>🏫 {profile.institution}{profile?.department ? ` · ${profile.department}` : ''}</Text>
                )}
                {profile?.department && !profile?.institution && (
                  <Text style={styles.infoText}>📚 {profile.department}</Text>
                )}
                {(profile?.age || profile?.gender) && (
                  <Text style={styles.infoText}>
                    {[profile?.age ? `${profile.age}歳` : null, profile?.gender && profile.gender !== '回答しない' ? profile.gender : null].filter(Boolean).join(' · ')}
                  </Text>
                )}
              </View>

              <View style={styles.stats}>
                <TouchableOpacity style={styles.stat} onPress={() => openFollowList('followers')}>
                  <Text style={styles.statNum}>{followerCount}</Text>
                  <Text style={styles.statLabel}>フォロワー</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.stat} onPress={() => openFollowList('following')}>
                  <Text style={styles.statNum}>{followingCount}</Text>
                  <Text style={styles.statLabel}>フォロー中</Text>
                </TouchableOpacity>
              </View>

              {profile?.interests?.length > 0 && (
                <View style={styles.interests}>
                  {profile.interests.map((i: string) => (
                    <View key={i} style={[styles.interestChip, { backgroundColor: CATEGORY_COLORS[i] ?? '#888' }]}>
                      <Text style={styles.interestText}>{i}</Text>
                    </View>
                  ))}
                </View>
              )}

              {currentUserId && currentUserId !== userId && (
                <TouchableOpacity
                  style={[styles.followButton, isFollowing && styles.followingButton]}
                  onPress={handleFollow}
                >
                  <Text style={[styles.followButtonText, isFollowing && styles.followingButtonText]}>
                    {isFollowing ? 'フォロー中' : 'フォローする'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <Text style={styles.sectionTitle}>❤️ いいねした記事</Text>
          </View>
        )}
        renderItem={({ item }) => {
          const data = item.article_data ?? {};
          const categories = data.categories ?? [];
          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => navigation.navigate('Detail', { article: data })}
              activeOpacity={0.8}
            >
              <View style={styles.badgeRow}>
                {categories.slice(0, 2).map((cat: string) => (
                  <View key={cat} style={[styles.badge, { backgroundColor: CATEGORY_COLORS[cat] ?? '#888' }]}>
                    <Text style={styles.badgeText}>{cat}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.cardTitle} numberOfLines={2}>{data.title}</Text>
            </TouchableOpacity>
          );
        }}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>いいねした記事はありません</Text>}
      />

      {/* フォロワー/フォロー一覧モーダル */}
      <Modal visible={showFollowList} transparent animationType="slide">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowFollowList(false)}>
          <TouchableOpacity style={styles.modalSheet} activeOpacity={1}>
            <Text style={styles.modalTitle}>{followListType === 'followers' ? 'フォロワー' : 'フォロー中'}</Text>
            {followListLoading ? (
              <ActivityIndicator color="#2196F3" style={{ marginTop: 32 }} />
            ) : followList.length === 0 ? (
              <Text style={styles.modalEmpty}>まだいません</Text>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {followList.map(u => {
                  const name = u.display_name ?? u.username ?? '不明';
                  return (
                    <TouchableOpacity
                      key={u.id}
                      style={styles.userRow}
                      onPress={() => { setShowFollowList(false); navigation.push('UserProfile', { userId: u.id }); }}
                    >
                      {u.avatar_url
                        ? <Image source={{ uri: u.avatar_url }} style={styles.rowAvatar} />
                        : <View style={styles.rowAvatarPlaceholder}><Text style={styles.rowAvatarInitial}>{name[0]?.toUpperCase()}</Text></View>
                      }
                      <View>
                        <Text style={styles.rowName}>{name}</Text>
                        {u.username && <Text style={styles.rowHandle}>@{u.username}</Text>}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  backButton: { paddingTop: Platform.OS === 'web' ? 20 : 60, paddingHorizontal: 20, paddingBottom: 12 },
  backText: { fontSize: 16, color: '#2196F3' },
  profileSection: { backgroundColor: '#fff', padding: 24, alignItems: 'center', marginBottom: 8 },
  avatar: { width: 80, height: 80, borderRadius: 40, marginBottom: 12 },
  avatarPlaceholder: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#2196F3', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  avatarInitial: { fontSize: 32, color: '#fff', fontWeight: 'bold' },
  displayName: { fontSize: 20, fontWeight: 'bold', color: '#1A1A1A' },
  username: { fontSize: 14, color: '#888', marginTop: 2 },
  stats: { flexDirection: 'row', marginTop: 16, marginBottom: 12 },
  stat: { alignItems: 'center', marginHorizontal: 20 },
  statNum: { fontSize: 20, fontWeight: 'bold', color: '#1A1A1A' },
  statLabel: { fontSize: 12, color: '#888', marginTop: 2 },
  interests: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 },
  interestChip: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, margin: 3 },
  interestText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  infoBlock: { marginTop: 8, alignItems: 'center', gap: 4 },
  infoText: { fontSize: 13, color: '#666', textAlign: 'center' },
  followButton: { marginTop: 16, backgroundColor: '#2196F3', borderRadius: 20, paddingHorizontal: 32, paddingVertical: 10 },
  followingButton: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#2196F3' },
  followButtonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  followingButtonText: { color: '#2196F3' },
  sectionTitle: { fontSize: 17, fontWeight: 'bold', color: '#1A1A1A', paddingHorizontal: 16, paddingVertical: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 32 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10 },
  badgeRow: { flexDirection: 'row', marginBottom: 6 },
  badge: { borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3, marginRight: 6 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  cardTitle: { fontSize: 15, fontWeight: 'bold', color: '#1A1A1A', lineHeight: 20 },
  empty: { textAlign: 'center', color: '#aaa', marginTop: 20, fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '70%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 16, textAlign: 'center' },
  modalEmpty: { textAlign: 'center', color: '#aaa', marginTop: 32, fontSize: 15 },
  userRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  rowAvatar: { width: 44, height: 44, borderRadius: 22, marginRight: 12 },
  rowAvatarPlaceholder: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#2196F3', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  rowAvatarInitial: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  rowName: { fontSize: 15, fontWeight: '600', color: '#1A1A1A' },
  rowHandle: { fontSize: 13, color: '#888', marginTop: 2 },
});
