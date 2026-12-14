import { StyleSheet, Platform, Text, View, TextInput, TouchableOpacity, ActivityIndicator, ScrollView } from 'react-native';
import { useState } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { supabase } from '../services/supabase';

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>;

const INTEREST_OPTIONS = [
  '物理学',
  '数学',
  'コンピュータサイエンス',
  '定量的生物学',
  '定量的財務',
  '統計学',
  '電気工学・システム科学',
  '経済学',
  '化学',
  '医学・歯学',
];

const GENDER_OPTIONS = ['男性', '女性', '回答しない'];

export default function OnboardingScreen({ navigation }: Props) {
  const [institution, setInstitution] = useState('');
  const [noInstitution, setNoInstitution] = useState(false);
  const [department, setDepartment] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const toggleInterest = (item: string) => {
    if (interests.includes(item)) {
      setInterests(interests.filter(i => i !== item));
    } else if (interests.length < 3) {
      setInterests([...interests, item]);
    }
  };

  const handleSave = async () => {
    if (interests.length !== 3) { setError('興味のある分野を3つ選んでください'); return; }
    setError('');
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }

    await supabase.from('profiles').update({
      institution: noInstitution ? null : institution || null,
      department: department || null,
      age: age ? parseInt(age, 10) : null,
      gender: gender || null,
      interests,
    }).eq('id', user.id);

    setLoading(false);
    navigation.replace('Home');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>プロフィール設定</Text>
      <Text style={styles.subtitle}>あなたに合った記事をお届けするために</Text>

      <Text style={styles.label}>在籍している教育機関</Text>
      <TextInput
        style={[styles.input, noInstitution && styles.inputDisabled]}
        placeholder="例：大阪大学、東京大学"
        placeholderTextColor="#aaa"
        value={institution}
        onChangeText={setInstitution}
        editable={!noInstitution}
      />
      <TouchableOpacity style={styles.checkRow} onPress={() => setNoInstitution(!noInstitution)}>
        <View style={[styles.checkbox, noInstitution && styles.checkboxChecked]}>
          {noInstitution && <Text style={styles.checkmark}>✓</Text>}
        </View>
        <Text style={styles.checkLabel}>なし / 回答しない</Text>
      </TouchableOpacity>

      <Text style={styles.label}>学部・学科</Text>
      <TextInput
        style={styles.input}
        placeholder="例：理学部化学科"
        placeholderTextColor="#aaa"
        value={department}
        onChangeText={setDepartment}
      />

      <Text style={styles.label}>年齢</Text>
      <TextInput
        style={styles.input}
        placeholder="例：21"
        placeholderTextColor="#aaa"
        value={age}
        onChangeText={setAge}
        keyboardType="number-pad"
        maxLength={3}
      />

      <Text style={styles.label}>性別</Text>
      <View style={styles.optionRow}>
        {GENDER_OPTIONS.map(opt => (
          <TouchableOpacity
            key={opt}
            style={[styles.optionChip, gender === opt && styles.optionChipSelected]}
            onPress={() => setGender(opt)}
            activeOpacity={0.7}
          >
            <Text style={[styles.optionText, gender === opt && styles.optionTextSelected]}>
              {opt}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>特に興味のある分野（3つ選択）</Text>
      <Text style={styles.hint}>{interests.length}/3 選択中</Text>
      <View style={styles.interestGrid}>
        {INTEREST_OPTIONS.map(item => {
          const selected = interests.includes(item);
          return (
            <TouchableOpacity
              key={item}
              style={[styles.interestChip, selected && styles.interestChipSelected]}
              onPress={() => toggleInterest(item)}
              activeOpacity={0.7}
            >
              <Text style={[styles.interestText, selected && styles.interestTextSelected]}>
                {item}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <TouchableOpacity style={styles.button} onPress={handleSave} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>SciBloomを始める</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 28, paddingTop: Platform.OS === 'web' ? 20 : 60, paddingBottom: 48 },
  title: { fontSize: 26, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#888', marginBottom: 36 },
  label: { fontSize: 13, fontWeight: '600', color: '#555', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10, marginTop: 20 },
  hint: { fontSize: 12, color: '#2196F3', marginBottom: 10 },
  input: {
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#1A1A1A',
  },
  inputDisabled: { opacity: 0.4 },
  checkRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  checkbox: {
    width: 22, height: 22, borderRadius: 6,
    borderWidth: 2, borderColor: '#DDD',
    marginRight: 10, alignItems: 'center', justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: '#2196F3', borderColor: '#2196F3' },
  checkmark: { color: '#fff', fontSize: 13, fontWeight: 'bold' },
  checkLabel: { fontSize: 15, color: '#555' },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap' },
  optionChip: {
    borderWidth: 1.5, borderColor: '#DDD', borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 8,
    margin: 4, backgroundColor: '#fff',
  },
  optionChipSelected: { backgroundColor: '#2196F3', borderColor: '#2196F3' },
  optionText: { fontSize: 14, color: '#555' },
  optionTextSelected: { color: '#fff', fontWeight: '600' },
  interestGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  interestChip: {
    borderWidth: 1.5, borderColor: '#DDD', borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 8,
    margin: 4, backgroundColor: '#fff',
  },
  interestChipSelected: { backgroundColor: '#2196F3', borderColor: '#2196F3' },
  interestText: { fontSize: 14, color: '#555' },
  interestTextSelected: { color: '#fff', fontWeight: '600' },
  error: { color: '#F44336', fontSize: 13, marginTop: 12 },
  button: {
    backgroundColor: '#2196F3', borderRadius: 12,
    paddingVertical: 16, alignItems: 'center', marginTop: 32,
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
