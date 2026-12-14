-- avatars バケットの RLS ポリシー設定
-- Supabase ダッシュボードの SQL Editor で実行してください

-- バケット作成（未作成の場合）
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- 既存ポリシーをいったん削除（重複防止）
DROP POLICY IF EXISTS "Users can upload own avatar"  ON storage.objects;
DROP POLICY IF EXISTS "Users can update own avatar"  ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own avatar"  ON storage.objects;
DROP POLICY IF EXISTS "Avatars are publicly readable" ON storage.objects;

-- 認証済みユーザーは自分のフォルダにアップロード可
CREATE POLICY "Users can upload own avatar" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'avatars'
  AND (auth.uid())::text = (storage.foldername(name))[1]
);

-- 上書き更新を許可
CREATE POLICY "Users can update own avatar" ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'avatars'
  AND (auth.uid())::text = (storage.foldername(name))[1]
);

-- 自分のアバターを削除可
CREATE POLICY "Users can delete own avatar" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'avatars'
  AND (auth.uid())::text = (storage.foldername(name))[1]
);

-- 全員が読み取り可（プロフィール画像表示用）
CREATE POLICY "Avatars are publicly readable" ON storage.objects
FOR SELECT TO public
USING (bucket_id = 'avatars');
