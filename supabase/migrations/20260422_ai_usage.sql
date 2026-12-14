-- AI使用量カラムを profiles テーブルに追加
-- Supabase ダッシュボード → SQL Editor で実行

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS ai_usage_today     integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ai_usage_reset_at  date    DEFAULT CURRENT_DATE;
