import { StyleSheet, Platform, Text, View, TouchableOpacity, ScrollView, TextInput, Alert } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { RootStackParamList } from '../../App';
import {
  getRefreshMode, setRefreshMode, RefreshMode, REFRESH_OPTIONS,
  getAutoInterval, setAutoInterval, AutoInterval, AUTO_INTERVAL_OPTIONS,
  getDeepLApiKey, setDeepLApiKey,
} from '../services/settings';
import { clearTranslationCache } from '../services/translationCache';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

export default function SettingsScreen({ navigation }: Props) {
  const [selected, setSelected] = useState<RefreshMode>('manual');
  const [autoInterval, setAutoIntervalState] = useState<AutoInterval>('none');
  const [deeplKey, setDeeplKey] = useState('');
  const [deeplSaved, setDeeplSaved] = useState(false);

  useFocusEffect(
    useCallback(() => {
      getRefreshMode().then(setSelected);
      getAutoInterval().then(setAutoIntervalState);
      getDeepLApiKey().then(setDeeplKey);
    }, [])
  );

  const handleSaveAll = async () => {
    try {
      await setRefreshMode(selected);
      await setAutoInterval(autoInterval);
      Alert.alert('保存完了', '更新設定を保存しました。', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      Alert.alert('エラー詳細', msg);
    }
  };

  const handleSaveDeepLKey = async () => {
    await setDeepLApiKey(deeplKey);
    await clearTranslationCache();
    setDeeplSaved(true);
    setTimeout(() => setDeeplSaved(false), 2000);
  };

  const handleClearDeepLKey = async () => {
    Alert.alert('APIキーを削除', 'DeepL APIキーを削除しますか？', [
      { text: 'キャンセル', style: 'cancel' },
      { text: '削除', style: 'destructive', onPress: async () => {
        await setDeepLApiKey('');
        setDeeplKey('');
      }},
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
        <Text style={styles.backText}>← 戻る</Text>
      </TouchableOpacity>

      <Text style={styles.title}>設定</Text>

      <Text style={styles.sectionTitle}>記事の更新タイミング</Text>

      {REFRESH_OPTIONS.map(opt => {
        const isSelected = selected === opt.value;
        return (
          <TouchableOpacity
            key={opt.value}
            style={[styles.option, isSelected && styles.optionSelected]}
            onPress={() => setSelected(opt.value)}
            activeOpacity={0.7}
          >
            <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
              {opt.label}
            </Text>
            <View style={[styles.checkCircle, isSelected && styles.checkCircleSelected]}>
              {isSelected && <Text style={styles.checkMark}>✓</Text>}
            </View>
          </TouchableOpacity>
        );
      })}

      <Text style={styles.note}>
        「手動のみ」の場合は、一覧画面を下に引っ張ると更新されます。
      </Text>

      {selected === 'manual' && (
        <View style={styles.subSection}>
          <Text style={styles.subSectionTitle}>自動更新も有効にする（任意）</Text>
          <Text style={styles.subNote}>手動での更新に加えて、自動でも更新します。</Text>
          {AUTO_INTERVAL_OPTIONS.map(opt => {
            const isSelected = autoInterval === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                style={[styles.subOption, isSelected && styles.subOptionSelected]}
                onPress={() => setAutoIntervalState(opt.value)}
                activeOpacity={0.7}
              >
                <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
                  {opt.label}
                </Text>
                <View style={[styles.checkCircle, isSelected && styles.checkCircleSelected]}>
                  {isSelected && <Text style={styles.checkMark}>✓</Text>}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* 更新設定の保存ボタン */}
      <TouchableOpacity
        style={styles.mainSaveButton}
        onPress={handleSaveAll}
        activeOpacity={0.8}
      >
        <Text style={styles.mainSaveButtonText}>更新設定を保存する</Text>
      </TouchableOpacity>

      <Text style={[styles.sectionTitle, { marginTop: 32 }]}>翻訳</Text>
      <Text style={styles.note}>
        DeepL無料アカウントのAPIキーを登録すると、記事タイトルが高品質な日本語に翻訳されます。未登録時はMyMemory（簡易翻訳）を使用します。
      </Text>
      <View style={styles.keyInputRow}>
        <TextInput
          style={styles.keyInput}
          placeholder="DeepL APIキーを入力..."
          placeholderTextColor="#aaa"
          value={deeplKey}
          onChangeText={setDeeplKey}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
        />
        <TouchableOpacity
          style={[styles.saveButton, deeplSaved && styles.saveButtonDone]}
          onPress={handleSaveDeepLKey}
        >
          <Text style={styles.saveButtonText}>{deeplSaved ? '保存済 ✓' : '保存'}</Text>
        </TouchableOpacity>
      </View>
      {deeplKey.length > 0 && (
        <TouchableOpacity onPress={handleClearDeepLKey}>
          <Text style={styles.clearKeyText}>APIキーを削除</Text>
        </TouchableOpacity>
      )}

      <Text style={[styles.sectionTitle, { marginTop: 32 }]}>サポート</Text>
      <TouchableOpacity style={styles.option} onPress={() => navigation.navigate('Feedback')} activeOpacity={0.7}>
        <Text style={styles.optionLabel}>💬 フィードバックを送る</Text>
        <Text style={{ color: '#aaa', fontSize: 18 }}>›</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },
  content: { padding: 24, paddingTop: Platform.OS === 'web' ? 20 : 60, paddingBottom: 48 },
  backButton: { marginBottom: 24 },
  backText: { fontSize: 16, color: '#2196F3' },
  title: { fontSize: 26, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 32 },
  sectionTitle: { fontSize: 13, fontWeight: '600', color: '#888', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 },
  option: {
    backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 16,
    marginBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1,
  },
  optionSelected: { backgroundColor: '#2196F3' },
  optionLabel: { fontSize: 16, color: '#1A1A1A' },
  optionLabelSelected: { color: '#fff', fontWeight: '600' },
  checkCircle: {
    width: 24, height: 24, borderRadius: 12,
    borderWidth: 2, borderColor: '#CCC',
    justifyContent: 'center', alignItems: 'center',
  },
  checkCircleSelected: { backgroundColor: '#fff', borderColor: '#fff' },
  checkMark: { fontSize: 13, color: '#2196F3', fontWeight: 'bold' },
  note: { marginTop: 4, marginBottom: 4, fontSize: 13, color: '#999', lineHeight: 20 },
  subSection: {
    marginTop: 20, backgroundColor: '#EEF6FF', borderRadius: 16,
    padding: 16, borderWidth: 1.5, borderColor: '#BBDEFB',
  },
  subSectionTitle: { fontSize: 14, fontWeight: '700', color: '#1565C0', marginBottom: 4 },
  subNote: { fontSize: 13, color: '#5C8BC8', marginBottom: 12, lineHeight: 18 },
  subOption: {
    backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14,
    marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderWidth: 1.5, borderColor: '#BBDEFB',
  },
  subOptionSelected: { backgroundColor: '#2196F3', borderColor: '#2196F3' },
  mainSaveButton: {
    backgroundColor: '#2196F3', borderRadius: 14, paddingVertical: 16,
    alignItems: 'center', marginTop: 20,
  },
mainSaveButtonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  keyInputRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
  keyInput: {
    flex: 1, backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 14, color: '#1A1A1A', borderWidth: 1.5, borderColor: '#E0E0E0',
  },
  saveButton: {
    backgroundColor: '#2196F3', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14,
  },
  saveButtonDone: { backgroundColor: '#4CAF50' },
  saveButtonText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  clearKeyText: { fontSize: 13, color: '#E53935', marginBottom: 4 },
});
