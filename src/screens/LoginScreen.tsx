import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { useState } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { supabase } from '../services/supabase';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const handleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setError(error.message);
    } catch {
      setError('ネットワークエラーが発生しました。再度お試しください。');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email.trim()) { setError('メールアドレスを入力してください'); return; }
    setError('');
    setResetLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: 'https://scibloom.vercel.app',
      });
      if (error) { setError(error.message); return; }
      setResetSent(true);
    } catch {
      setError('ネットワークエラーが発生しました。');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.inner}>
        <Text style={styles.title}>SciBloom</Text>
        <Text style={styles.subtitle}>深く潜る。鋭く咲く。</Text>

        <View style={styles.form}>
          {resetMode ? (
            resetSent ? (
              <View style={styles.sentBox}>
                <Text style={styles.sentText}>パスワードリセットのメールを送りました。{'\n'}メール内のリンクをタップしてください。</Text>
                <TouchableOpacity onPress={() => { setResetMode(false); setResetSent(false); setError(''); }}>
                  <Text style={styles.linkText}>← ログインに戻る</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <Text style={styles.resetTitle}>パスワードリセット</Text>
                <TextInput
                  style={styles.input}
                  placeholder="登録したメールアドレス"
                  placeholderTextColor="#aaa"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
                {error ? <Text style={styles.error}>{error}</Text> : null}
                <TouchableOpacity style={styles.button} onPress={handleResetPassword} disabled={resetLoading}>
                  {resetLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>リセットメールを送る</Text>}
                </TouchableOpacity>
                <TouchableOpacity style={styles.linkButton} onPress={() => { setResetMode(false); setError(''); }}>
                  <Text style={styles.linkText}>← ログインに戻る</Text>
                </TouchableOpacity>
              </>
            )
          ) : (
            <>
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
                placeholder="パスワード"
                placeholderTextColor="#aaa"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <TouchableOpacity style={styles.button} onPress={handleLogin} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>ログイン</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={styles.linkButton} onPress={() => { setResetMode(true); setError(''); }}>
                <Text style={styles.forgotText}>パスワードを忘れた方はこちら</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.linkButton} onPress={() => navigation.navigate('Register')}>
                <Text style={styles.linkText}>アカウントを作成する →</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  inner: { flex: 1, justifyContent: 'center', padding: 32 },
  title: { fontSize: 36, fontWeight: 'bold', color: '#1A1A1A', textAlign: 'center' },
  subtitle: { fontSize: 14, color: '#888', textAlign: 'center', marginTop: 6, marginBottom: 48 },
  form: { width: '100%' },
  resetTitle: { fontSize: 20, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 20 },
  input: { backgroundColor: '#F5F5F5', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: '#1A1A1A', marginBottom: 12 },
  error: { color: '#F44336', fontSize: 13, marginBottom: 8, textAlign: 'center' },
  button: { backgroundColor: '#2196F3', borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  linkButton: { marginTop: 16, alignItems: 'center' },
  linkText: { color: '#2196F3', fontSize: 14 },
  forgotText: { color: '#888', fontSize: 13 },
  sentBox: { alignItems: 'center', gap: 20 },
  sentText: { fontSize: 15, color: '#333', textAlign: 'center', lineHeight: 24 },
});
