import {
  StyleSheet, Platform, Text, View, TouchableOpacity, ScrollView,
  ActivityIndicator, Alert,
} from 'react-native';
import { useState, useEffect } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { supabase } from '../services/supabase';

type Props = NativeStackScreenProps<RootStackParamList, 'Subscription'>;

type Tier = 'free' | 'pro' | 'lab';

const PLANS: {
  id: Tier;
  name: string;
  price: string;
  priceNote: string;
  color: string;
  features: string[];
  badge?: string;
}[] = [
  {
    id: 'free',
    name: 'Free',
    price: '¥0',
    priceNote: '無料',
    color: '#888',
    features: [
      'フィード閲覧（全ソース）',
      '記事の保存（最大10件）',
      'DM・メッセージ機能',
      'AI質問：1日3回まで',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '¥780',
    priceNote: '/ 月',
    color: '#2196F3',
    badge: 'おすすめ',
    features: [
      'Free の全機能',
      'AI質問：1日20回まで',
      '記事の無制限保存',
      '全ソース横断検索（本文まで）',
      '広告なし',
    ],
  },
  {
    id: 'lab',
    name: 'Lab',
    price: '¥1,480',
    priceNote: '/ 月',
    color: '#9C27B0',
    badge: '研究者向け',
    features: [
      'Pro の全機能',
      'AI質問：無制限',
      '機関リポジトリ連携',
      'チームメンバー最大5人',
      '引用管理エクスポート',
    ],
  },
];

export default function SubscriptionScreen({ navigation }: Props) {
  const [currentTier, setCurrentTier] = useState<Tier>('free');
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<Tier | null>(null);

  useEffect(() => { load(); }, []);

  const load = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }
    const { data } = await supabase
      .from('profiles')
      .select('subscription_tier, subscription_expires_at')
      .eq('id', user.id)
      .single();
    if (data) {
      const tier = data.subscription_tier as Tier | null;
      const expires = data.subscription_expires_at as string | null;
      const isActive = tier && tier !== 'free' && expires && new Date(expires) > new Date();
      setCurrentTier(isActive ? tier! : 'free');
      setExpiresAt(isActive ? expires : null);
    }
    setLoading(false);
  };

  const handleSubscribe = async (tier: Tier) => {
    if (tier === currentTier) return;
    if (tier === 'free') {
      Alert.alert(
        'プランをダウングレード',
        'Free プランに変更します。保存済み記事が10件を超えている場合、古いものから削除されます。',
        [
          { text: 'キャンセル', style: 'cancel' },
          { text: '変更する', style: 'destructive', onPress: () => downgrade() },
        ]
      );
      return;
    }

    Alert.alert(
      `${PLANS.find(p => p.id === tier)?.name} プランに登録`,
      '現在、決済システムは準備中です。正式リリース時にご利用いただけます。\n\nベータ期間中は全機能を無料でお試しいただけます。',
      [
        { text: 'キャンセル', style: 'cancel' },
        {
          text: 'ベータ版で試す', onPress: async () => {
            setProcessing(tier);
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;
            const expires = new Date();
            expires.setMonth(expires.getMonth() + 1);
            await supabase.from('profiles').update({
              subscription_tier: tier,
              subscription_expires_at: expires.toISOString(),
            }).eq('id', user.id);
            setCurrentTier(tier);
            setExpiresAt(expires.toISOString());
            setProcessing(null);
            Alert.alert('完了', `${PLANS.find(p => p.id === tier)?.name} プランを1ヶ月間お試しください！`);
          }
        },
      ]
    );
  };

  const downgrade = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from('profiles').update({
      subscription_tier: 'free',
      subscription_expires_at: null,
    }).eq('id', user.id);
    setCurrentTier('free');
    setExpiresAt(null);
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color="#2196F3" /></View>;
  }

  const currentPlan = PLANS.find(p => p.id === currentTier)!;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← 戻る</Text>
        </TouchableOpacity>
        <Text style={styles.title}>プラン</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* 現在のプラン */}
        <View style={[styles.currentBanner, { borderColor: currentPlan.color }]}>
          <Text style={styles.currentLabel}>現在のプラン</Text>
          <Text style={[styles.currentTierName, { color: currentPlan.color }]}>{currentPlan.name}</Text>
          {expiresAt && (
            <Text style={styles.expiresText}>
              {new Date(expiresAt).toLocaleDateString('ja-JP')} まで有効
            </Text>
          )}
        </View>

        {/* プランカード */}
        {PLANS.map(plan => {
          const isActive = plan.id === currentTier;
          return (
            <View key={plan.id} style={[styles.card, isActive && { borderColor: plan.color, borderWidth: 2.5 }]}>
              {plan.badge && (
                <View style={[styles.badgeTag, { backgroundColor: plan.color }]}>
                  <Text style={styles.badgeTagText}>{plan.badge}</Text>
                </View>
              )}
              <View style={styles.cardTop}>
                <View>
                  <Text style={[styles.planName, { color: plan.color }]}>{plan.name}</Text>
                  <View style={styles.priceRow}>
                    <Text style={styles.planPrice}>{plan.price}</Text>
                    <Text style={styles.planPriceNote}>{plan.priceNote}</Text>
                  </View>
                </View>
                {isActive ? (
                  <View style={[styles.activeChip, { backgroundColor: plan.color }]}>
                    <Text style={styles.activeChipText}>利用中</Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[styles.selectBtn, { backgroundColor: plan.color }, processing === plan.id && styles.selectBtnDisabled]}
                    onPress={() => handleSubscribe(plan.id)}
                    disabled={processing !== null}
                  >
                    {processing === plan.id
                      ? <ActivityIndicator size="small" color="#fff" />
                      : <Text style={styles.selectBtnText}>{plan.id === 'free' ? 'ダウングレード' : '登録する'}</Text>
                    }
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.featureList}>
                {plan.features.map((f, i) => (
                  <View key={i} style={styles.featureRow}>
                    <Text style={[styles.featureCheck, { color: plan.color }]}>✓</Text>
                    <Text style={styles.featureText}>{f}</Text>
                  </View>
                ))}
              </View>
            </View>
          );
        })}

        <Text style={styles.note}>
          ※ ベータ期間中は全プランを無料でお試しいただけます。{'\n'}
          決済システムは正式リリース時に導入予定です。
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingTop: Platform.OS === 'web' ? 20 : 60, paddingBottom: 16, paddingHorizontal: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E0E0E0' },
  backText: { fontSize: 16, color: '#2196F3', marginBottom: 8 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1A1A1A' },
  scroll: { padding: 20, paddingBottom: 48 },
  currentBanner: {
    backgroundColor: '#fff', borderRadius: 16, borderWidth: 2,
    padding: 16, marginBottom: 20, alignItems: 'center',
  },
  currentLabel: { fontSize: 12, color: '#888', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8 },
  currentTierName: { fontSize: 28, fontWeight: 'bold', marginTop: 4 },
  expiresText: { fontSize: 13, color: '#888', marginTop: 4 },
  card: {
    backgroundColor: '#fff', borderRadius: 16, padding: 20, marginBottom: 16,
    borderWidth: 1.5, borderColor: '#E8E8E8',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
    overflow: 'visible',
  },
  badgeTag: {
    position: 'absolute', top: -12, right: 16,
    borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4,
  },
  badgeTagText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  planName: { fontSize: 22, fontWeight: 'bold' },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 2 },
  planPrice: { fontSize: 26, fontWeight: 'bold', color: '#1A1A1A' },
  planPriceNote: { fontSize: 14, color: '#888', marginLeft: 4, marginBottom: 3 },
  activeChip: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  activeChipText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  selectBtn: { borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10 },
  selectBtnDisabled: { opacity: 0.5 },
  selectBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  featureList: { borderTopWidth: 1, borderTopColor: '#F0F0F0', paddingTop: 14 },
  featureRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  featureCheck: { fontWeight: '700', fontSize: 15, marginRight: 10, marginTop: 1 },
  featureText: { fontSize: 14, color: '#444', flex: 1, lineHeight: 20 },
  note: { fontSize: 12, color: '#aaa', textAlign: 'center', lineHeight: 18, marginTop: 8 },
});
