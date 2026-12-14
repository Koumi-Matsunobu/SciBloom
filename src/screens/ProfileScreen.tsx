import { StyleSheet, Platform, Text, View, TextInput, TouchableOpacity, ActivityIndicator, ScrollView, Alert, Image, Modal } from 'react-native';
import { useState, useEffect } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { supabase } from '../services/supabase';
import { pickAndUploadAvatar } from '../services/storage';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

const INTEREST_OPTIONS = [
  '物理学', '数学', 'コンピュータサイエンス', '定量的生物学',
  '定量的財務', '統計学', '電気工学・システム科学', '経済学', '化学', '医学・歯学',
];
const GENDER_OPTIONS = ['男性', '女性', '回答しない'];

export default function ProfileScreen({ navigation }: Props) {
  const [userId, setUserId] = useState('');
  const [email, setEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [institution, setInstitution] = useState('');
  const [noInstitution, setNoInstitution] = useState(false);
  const [department, setDepartment] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [followerCount, setFollowerCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [followList, setFollowList] = useState<{ id: string; display_name: string | null; username: string | null; avatar_url: string | null }[]>([]);
  const [followListType, setFollowListType] = useState<'followers' | 'following'>('followers');
  const [showFollowList, setShowFollowList] = useState(false);
  const [followListLoading, setFollowListLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  useEffect(() => { load(); }, []);

  const load = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);
    setEmail(user.email ?? '');

    const [profileRes, followersRes, followingRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('follows').select('id', { count: 'exact' }).eq('following_id', user.id),
      supabase.from('follows').select('id', { count: 'exact' }).eq('follower_id', user.id),
    ]);

    const d = profileRes.data;
    if (d) {
      setAvatarUrl(d.avatar_url ?? null);
      setDisplayName(d.display_name ?? '');
      setUsername(d.username ?? '');
      setInstitution(d.institution ?? '');
      setNoInstitution(!d.institution);
      setDepartment(d.department ?? '');
      setAge(d.age?.toString() ?? '');
      setGender(d.gender ?? '');
      setInterests(d.interests ?? []);
    }
    setFollowerCount(followersRes.count ?? 0);
    setFollowingCount(followingRes.count ?? 0);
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
      setFollowList(data ?? []);
    } else {
      setFollowList([]);
    }
    setFollowListLoading(false);
  };

  const handleAvatarPress = async () => {
    setUploadingAvatar(true);
    const url = await pickAndUploadAvatar(userId);
    if (url) {
      setAvatarUrl(url);
      await supabase.from('profiles').update({ avatar_url: url }).eq('id', userId);
    }
    setUploadingAvatar(false);
  };

  const toggleInterest = (item: string) => {
    if (interests.includes(item)) setInterests(interests.filter(i => i !== item));
    else if (interests.length < 3) setInterests([...interests, item]);
  };

  const handleSave = async () => {
    if (interests.length !== 3) { Alert.alert('興味のある分野を3つ選んでください'); return; }
    setSaving(true);
    await supabase.from('profiles').update({
      display_name: displayName || null,
      username: username || null,
      institution: noInstitution ? null : institution || null,
      department: department || null,
      age: age ? parseInt(age, 10) : null,
      gender: gender || null,
      interests,
    }).eq('id', userId);
    setSaving(false);
    Alert.alert('保存しました');
  };

  const handleLogout = () => {
    Alert.alert('ログアウト', 'ログアウトしますか？', [
      { text: 'キャンセル', style: 'cancel' },
      { text: 'ログアウト', style: 'destructive', onPress: () => supabase.auth.signOut() },
    ]);
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#2196F3" /></View>;

  return (
    <>
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
        <Text style={styles.backText}>← 戻る</Text>
      </TouchableOpacity>
      <Text style={styles.title}>プロフィール</Text>

      {/* アバター */}
      <View style={styles.avatarSection}>
        <TouchableOpacity onPress={handleAvatarPress} disabled={uploadingAvatar}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarInitial}>
                {(displayName || username || email)[0]?.toUpperCase() ?? '?'}
              </Text>
            </View>
          )}
          <View style={styles.avatarEdit}>
            {uploadingAvatar ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.avatarEditText}>✏️</Text>}
          </View>
        </TouchableOpacity>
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
      </View>

      <Text style={styles.label}>公開名（表示名）</Text>
      <TextInput style={styles.input} placeholder="例：光海" placeholderTextColor="#aaa" value={displayName} onChangeText={setDisplayName} />

      <Text style={styles.label}>ユーザーID（@）</Text>
      <TextInput style={styles.input} placeholder="例：callmekoum1" placeholderTextColor="#aaa" value={username} onChangeText={setUsername} autoCapitalize="none" />

      <Text style={styles.label}>メールアドレス</Text>
      <View style={styles.readOnly}><Text style={styles.readOnlyText}>{email}</Text></View>

      <Text style={styles.label}>在籍している教育機関</Text>
      <TextInput style={[styles.input, noInstitution && styles.inputDisabled]} placeholder="例：大阪大学" placeholderTextColor="#aaa" value={institution} onChangeText={setInstitution} editable={!noInstitution} />
      <TouchableOpacity style={styles.checkRow} onPress={() => setNoInstitution(!noInstitution)}>
        <View style={[styles.checkbox, noInstitution && styles.checkboxChecked]}>
          {noInstitution && <Text style={styles.checkmark}>✓</Text>}
        </View>
        <Text style={styles.checkLabel}>なし / 回答しない</Text>
      </TouchableOpacity>

      <Text style={styles.label}>学部・学科</Text>
      <TextInput style={styles.input} placeholder="例：理学部化学科" placeholderTextColor="#aaa" value={department} onChangeText={setDepartment} />

      <Text style={styles.label}>年齢</Text>
      <TextInput style={styles.input} placeholder="例：21" placeholderTextColor="#aaa" value={age} onChangeText={setAge} keyboardType="number-pad" maxLength={3} />

      <Text style={styles.label}>性別</Text>
      <View style={styles.optionRow}>
        {GENDER_OPTIONS.map(opt => (
          <TouchableOpacity key={opt} style={[styles.chip, gender === opt && styles.chipSelected]} onPress={() => setGender(opt)}>
            <Text style={[styles.chipText, gender === opt && styles.chipTextSelected]}>{opt}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>興味のある分野（3つ）</Text>
      <Text style={styles.hint}>{interests.length}/3 選択中</Text>
      <View style={styles.optionRow}>
        {INTEREST_OPTIONS.map(item => {
          const selected = interests.includes(item);
          return (
            <TouchableOpacity key={item} style={[styles.chip, selected && styles.chipSelected]} onPress={() => toggleInterest(item)}>
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{item}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity style={styles.saveButton} onPress={handleSave} disabled={saving}>
        {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>保存する</Text>}
      </TouchableOpacity>
      <TouchableOpacity style={styles.subscriptionButton} onPress={() => navigation.navigate('Subscription')}>
        <Text style={styles.subscriptionText}>⭐ プラン・サブスクリプション</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.logoutText}>ログアウト</Text>
      </TouchableOpacity>
    </ScrollView>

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
                    onPress={() => { setShowFollowList(false); navigation.navigate('UserProfile', { userId: u.id }); }}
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
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 24, paddingTop: Platform.OS === 'web' ? 20 : 60, paddingBottom: 48 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  backButton: { marginBottom: 24 },
  backText: { fontSize: 16, color: '#2196F3' },
  title: { fontSize: 26, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 24 },
  avatarSection: { alignItems: 'center', marginBottom: 24, flexDirection: 'row', justifyContent: 'space-around' },
  avatar: { width: 80, height: 80, borderRadius: 40 },
  avatarPlaceholder: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#2196F3', justifyContent: 'center', alignItems: 'center' },
  avatarInitial: { fontSize: 32, color: '#fff', fontWeight: 'bold' },
  avatarEdit: { position: 'absolute', bottom: 0, right: 0, backgroundColor: '#2196F3', width: 24, height: 24, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  avatarEditText: { fontSize: 12 },
  stats: { flexDirection: 'row' },
  stat: { alignItems: 'center', marginHorizontal: 16 },
  statNum: { fontSize: 22, fontWeight: 'bold', color: '#1A1A1A' },
  statLabel: { fontSize: 12, color: '#888', marginTop: 2 },
  label: { fontSize: 13, fontWeight: '600', color: '#555', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8, marginTop: 20 },
  hint: { fontSize: 12, color: '#2196F3', marginBottom: 8 },
  readOnly: { backgroundColor: '#F5F5F5', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14 },
  readOnlyText: { fontSize: 16, color: '#888' },
  input: { backgroundColor: '#F5F5F5', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: '#1A1A1A' },
  inputDisabled: { opacity: 0.4 },
  checkRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: '#DDD', marginRight: 10, alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: '#2196F3', borderColor: '#2196F3' },
  checkmark: { color: '#fff', fontSize: 13, fontWeight: 'bold' },
  checkLabel: { fontSize: 15, color: '#555' },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { borderWidth: 1.5, borderColor: '#DDD', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, margin: 4, backgroundColor: '#fff' },
  chipSelected: { backgroundColor: '#2196F3', borderColor: '#2196F3' },
  chipText: { fontSize: 14, color: '#555' },
  chipTextSelected: { color: '#fff', fontWeight: '600' },
  saveButton: { backgroundColor: '#2196F3', borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 32 },
  saveButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  subscriptionButton: { marginTop: 12, borderRadius: 12, paddingVertical: 16, alignItems: 'center', backgroundColor: '#FFF8E1', borderWidth: 1.5, borderColor: '#FFC107' },
  subscriptionText: { color: '#F57C00', fontSize: 15, fontWeight: '700' },
  logoutButton: { marginTop: 12, borderRadius: 12, paddingVertical: 16, alignItems: 'center', borderWidth: 1.5, borderColor: '#FF3B30' },
  logoutText: { color: '#FF3B30', fontSize: 16, fontWeight: '600' },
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
