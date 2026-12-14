import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, ScrollView, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useState } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';

type Props = NativeStackScreenProps<RootStackParamList, 'Feedback'>;

const CATEGORIES = [
  '🐛 バグ報告',
  '💡 機能の提案',
  '🎨 UIの改善',
  '📄 記事・コンテンツ',
  '🤝 コミュニティ',
  '💬 その他',
];

const FORMSPREE_ID = process.env.EXPO_PUBLIC_FORMSPREE_ID;

export default function FeedbackScreen({ navigation }: Props) {
  const [category, setCategory] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    if (!category || !message.trim()) {
      Alert.alert('カテゴリとメッセージを入力してください');
      return;
    }
    setSending(true);
    try {
      const res = await fetch(`https://formspree.io/f/${FORMSPREE_ID}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          _subject: `[SciBloom] ${category}`,
          category,
          message,
        }),
      });
      if (res.ok) {
        Alert.alert('送信しました', 'フィードバックありがとうございます。', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else {
        Alert.alert('送信に失敗しました', 'しばらくしてから再度お試しください。');
      }
    } catch {
      Alert.alert('通信エラー', 'ネットワークを確認してください。');
    }
    setSending(false);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← 戻る</Text>
        </TouchableOpacity>

        <Text style={styles.title}>フィードバック</Text>
        <Text style={styles.subtitle}>ご意見・改善要望をお聞かせください。SciBloomチームに直接届きます。</Text>

        <Text style={styles.label}>カテゴリ</Text>
        <View style={styles.categoryGrid}>
          {CATEGORIES.map(cat => (
            <TouchableOpacity
              key={cat}
              style={[styles.categoryChip, category === cat && styles.categoryChipActive]}
              onPress={() => setCategory(cat)}
              activeOpacity={0.7}
            >
              <Text style={[styles.categoryText, category === cat && styles.categoryTextActive]}>
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>メッセージ</Text>
        <TextInput
          style={styles.textArea}
          placeholder="詳しく教えてください..."
          placeholderTextColor="#aaa"
          value={message}
          onChangeText={setMessage}
          multiline
          numberOfLines={6}
          textAlignVertical="top"
        />

        <TouchableOpacity
          style={[styles.sendButton, (!category || !message.trim() || sending) && styles.sendButtonDisabled]}
          onPress={handleSend}
          disabled={!category || !message.trim() || sending}
        >
          {sending
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.sendButtonText}>送信する</Text>
          }
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 24, paddingTop: Platform.OS === 'web' ? 20 : 60, paddingBottom: 48 },
  backButton: { marginBottom: 24 },
  backText: { fontSize: 16, color: '#2196F3' },
  title: { fontSize: 26, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#888', lineHeight: 20, marginBottom: 28 },
  label: { fontSize: 13, fontWeight: '600', color: '#555', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12, marginTop: 8 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 },
  categoryChip: {
    borderWidth: 1.5, borderColor: '#DDD', borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 8, margin: 4, backgroundColor: '#fff',
  },
  categoryChipActive: { backgroundColor: '#2196F3', borderColor: '#2196F3' },
  categoryText: { fontSize: 14, color: '#555' },
  categoryTextActive: { color: '#fff', fontWeight: '600' },
  textArea: {
    backgroundColor: '#F5F5F5', borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 15, color: '#1A1A1A', minHeight: 140,
    marginTop: 8,
  },
  sendButton: {
    backgroundColor: '#2196F3', borderRadius: 12,
    paddingVertical: 16, alignItems: 'center', marginTop: 24,
  },
  sendButtonDisabled: { opacity: 0.4 },
  sendButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
