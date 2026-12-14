import { supabase } from './supabase';

export type Tier = 'free' | 'pro' | 'lab';

export const AI_DAILY_LIMITS: Record<Tier, number> = {
  free: 3,
  pro: 20,
  lab: -1, // 無制限
};

export type AiUsageInfo = {
  canUse: boolean;
  used: number;
  limit: number;    // -1 = 無制限
  remaining: number; // -1 = 無制限
  tier: Tier;
};

export async function getAiUsageInfo(): Promise<AiUsageInfo> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { canUse: false, used: 0, limit: 3, remaining: 0, tier: 'free' };

  const { data } = await supabase
    .from('profiles')
    .select('subscription_tier, subscription_expires_at, ai_usage_today, ai_usage_reset_at')
    .eq('id', user.id)
    .single();

  const today = new Date().toISOString().split('T')[0];
  const resetAt: string = data?.ai_usage_reset_at ?? '';
  const needsReset = resetAt !== today;

  // 日付が変わっていたらリセット
  if (needsReset) {
    await supabase.from('profiles').update({
      ai_usage_today: 0,
      ai_usage_reset_at: today,
    }).eq('id', user.id);
  }

  const used = needsReset ? 0 : (data?.ai_usage_today ?? 0);

  // サブスクが有効かチェック
  const rawTier = data?.subscription_tier as Tier | null;
  const expires = data?.subscription_expires_at as string | null;
  const isActive = rawTier && rawTier !== 'free' && expires && new Date(expires) > new Date();
  const tier: Tier = isActive ? rawTier! : 'free';

  const limit = AI_DAILY_LIMITS[tier];
  const canUse = limit === -1 || used < limit;
  const remaining = limit === -1 ? -1 : Math.max(0, limit - used);

  return { canUse, used, limit, remaining, tier };
}

// 広告視聴後にai_usage_todayを1減らす（1回分を返却）
export async function addAdBonus(): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const today = new Date().toISOString().split('T')[0];
  const { data } = await supabase
    .from('profiles')
    .select('ai_usage_today, ai_usage_reset_at')
    .eq('id', user.id)
    .single();

  const resetAt: string = data?.ai_usage_reset_at ?? '';
  const currentCount = resetAt === today ? (data?.ai_usage_today ?? 0) : 0;

  await supabase.from('profiles').update({
    ai_usage_today: Math.max(0, currentCount - 1),
    ai_usage_reset_at: today,
  }).eq('id', user.id);
}

export async function incrementAiUsage(): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const today = new Date().toISOString().split('T')[0];

  const { data } = await supabase
    .from('profiles')
    .select('ai_usage_today, ai_usage_reset_at')
    .eq('id', user.id)
    .single();

  const resetAt: string = data?.ai_usage_reset_at ?? '';
  const currentCount = resetAt === today ? (data?.ai_usage_today ?? 0) : 0;

  await supabase.from('profiles').update({
    ai_usage_today: currentCount + 1,
    ai_usage_reset_at: today,
  }).eq('id', user.id);
}
