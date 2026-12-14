import { StyleSheet, Platform, Text, View, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useState, useEffect } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { supabase } from '../services/supabase';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

type Notification = {
  id: string;
  type: string;
  message: string;
  read: boolean;
  created_at: string;
  actor_id: string | null;
};

export default function NotificationsScreen({ navigation }: Props) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { load(); }, []);

  const load = async () => {
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false });
    setNotifications(data ?? []);
    setLoading(false);
    await supabase.from('notifications').update({ read: true }).eq('read', false);
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const iconFor = (type: string) => {
    if (type === 'new_follower') return '👤';
    if (type === 'category_update') return '📄';
    return '🔔';
  };

  const handleTap = (item: Notification) => {
    if (item.type === 'new_follower' && item.actor_id) {
      navigation.navigate('UserProfile', { userId: item.actor_id });
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← 戻る</Text>
        </TouchableOpacity>
        <Text style={styles.title}>通知</Text>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color="#2196F3" />
      ) : notifications.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>通知はありません</Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.item, !item.read && styles.itemUnread]}
              onPress={() => handleTap(item)}
              activeOpacity={item.actor_id ? 0.7 : 1}
            >
              <Text style={styles.icon}>{iconFor(item.type)}</Text>
              <View style={styles.itemBody}>
                <Text style={styles.message}>{item.message}</Text>
                <Text style={styles.date}>{formatDate(item.created_at)}</Text>
              </View>
              <View style={styles.itemRight}>
                {!item.read && <View style={styles.dot} />}
                {item.type === 'new_follower' && item.actor_id && (
                  <Text style={styles.chevron}>›</Text>
                )}
              </View>
            </TouchableOpacity>
          )}
          contentContainerStyle={styles.list}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },
  header: { paddingTop: Platform.OS === 'web' ? 20 : 60, paddingBottom: 16, paddingHorizontal: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E0E0E0' },
  backText: { fontSize: 16, color: '#2196F3', marginBottom: 8 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1A1A1A' },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: 15, color: '#aaa' },
  list: { padding: 16 },
  item: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10 },
  itemUnread: { backgroundColor: '#EEF6FF' },
  icon: { fontSize: 22, marginRight: 12 },
  itemBody: { flex: 1 },
  message: { fontSize: 15, color: '#1A1A1A' },
  date: { fontSize: 12, color: '#aaa', marginTop: 4 },
  itemRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#2196F3' },
  chevron: { fontSize: 20, color: '#aaa', fontWeight: '300' },
});
