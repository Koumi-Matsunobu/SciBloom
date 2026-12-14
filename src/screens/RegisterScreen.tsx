import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useState } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { supabase } from '../services/supabase';

type Props = NativeStackScreenProps<RootStackParamList, 'Register'>;

export default function RegisterScreen({ navigation }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [emailSent, setEmailSent] = useState(false);

  const handleRegister = async () => {
    setError('');
    if (!email.trim()) { setError('メールアドレスを入力してください'); return; }
    if (password.length < 6) { setError('パスワードは6文字以上にしてください'); return; }
    setLoading(true);
    const { data, error: signUpError } = await supabase.auth.signUp({ email: email.trim(), password });
    setLoading(false);
    if (signUpError) { setError(signUpError.message); return; }
    if (data.session) {
      // メール確認なし設定の場合：即座にログイン
      navigation.navigate('Onboarding');
    } else if (data.user) {
      // メール確認あり設定の場合：確認メール送信済み
      setEmailSent(true);
    }
  };

  if (emailSent) {
    return (
      <View style={styles.container}>
        <View style={styles.inner}>
          <Text style={styles.title}>メールを確認してください</Text>
          <Text style={styles.sentDesc}>
            <Text style={{ fontWeight: '700' }}>{email}</Text>
            {'\n\n'}に確認メールを送りました。{'\n'}メール内の「Confirm your mail」リンクをタップして登録を完了してください。
          </Text>
          <Text style={styles.sentNote}>確認後、このページを閉じてアプリを再度開いてください。</Text>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← 戻る</Text>
        </TouchableOpacity>

        <Text style={styles.title}>アカウント作成</Text>

        <TextInput
          style={styles.input}
          placeholder="メールアドレス"
          placeholderTextColor="#aaa"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <TextInput
          style={styles.input}
          placeholder="パスワード（6文字以上）"
          placeholderTextColor="#aaa"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <TouchableOpacity style={styles.button} onPress={handleRegister} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>次へ →</Text>}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  inner: { padding: 32, paddingTop: Platform.OS === 'web' ? 20 : 60 },
  backButton: { marginBottom: 32 },
  backText: { fontSize: 16, color: '#2196F3' },
  title: { fontSize: 28, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 32 },
  input: {
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#1A1A1A',
    marginBottom: 12,
  },
  error: { color: '#F44336', fontSize: 13, marginBottom: 8 },
  sentDesc: { fontSize: 16, color: '#333', lineHeight: 26, marginBottom: 24 },
  sentNote: { fontSize: 13, color: '#888', lineHeight: 20 },
  button: {
    backgroundColor: '#2196F3',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
