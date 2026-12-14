# MIGRATION_CONTEXT.md
# Claude Code → Codex CLI 移行コンテキスト
# 作成日: 2026-12-14

---

## 開発者プロファイル

- **名前**: 光海（こうみ）
- **思考スタイル**: 第一原理思考・構造的・本質主義
- **対話ルール**:
  - 敬語不要、論理的に簡潔に
  - 曖昧な指示 → 論理的な選択肢を提示してから実行
  - 大規模変更・リファクタリング前には必ず**Planを提示して承認を得てから**実行
  - コードは書いた後、フェーズ完了時に非表示化（トークン節約）
  - 作業完了確認は「できたらEnterを押して」方式
- **コードポリシー**:
  - 可読性・保守性を最優先
  - **`.env`厳守**: 環境変数は必ず`.env`管理、コードにハードコード禁止
  - `.env`は`.gitignore`に追加済みであること
- **ビジネス哲学**:
  - Leverage Over Labor（AI活用で知性をスケール）
  - High-End Positioning（圧倒的品質・独自美学で低価格競争を回避）
  - Process to Content（作業プロセス自体をnote/SNS等で収益化）
  - Disruptive Mindset（市場のバグを第一原理で再定義）

---

## 光海のパーソナリティ・価値観

- **美学**: 論理的な美しさ・構造の清潔さを好む。冗長・曖昧・装飾過多を嫌う
- **音楽**: The 1975的な重層的質感を好む（Logic Pro制作にも反映）
- **メンタル**: うつ病と付き合いながら活動している。調子が悪い週は最低限だけこなせばよい。完璧主義より継続を優先
- **目標軸**: 「生産性と幸福度の最大化」を常に判断基準にする

## 光海の中長期プラン

| 時期 | 内容 |
|---|---|
| 2026年4〜9月 | マネタイズに全集中（現フェーズ）。受験勉強はしない |
| 2026年10月 | 日本分析化学専門学校（通信制・先端化学分析学科）入学 |
| 2027年10月〜 | 専門深化 + 編入対策開始 |
| 2028年夏 | 神戸大学 or 大阪公立大学 理学部 3年次編入試験 |
| 2028〜2029年 | 大学3年次編入 |

**編入試験科目**: 化学（分析・有機・物理）、数学（線形代数・微積分）、英語（読解）、面接  
**未解決事項**: 通信制3年課程で2年修了見込みによる編入受験が可能か要確認

---

## プロジェクト一覧

### 1. niyari — 法律の矛盾・抜け穴分析ツール

**パス**: `/Users/koumi/projects/niyari`  
**ステータス**: Beta / 動作可能な初期実装完了  
**デプロイ先**: 未定（Vercel想定）

#### 概要
日本の法律条文を検索・選択し、AIが「矛盾・抜け穴・条例差異」を分析して表示するWebアプリ。

#### 技術スタック
| 項目 | 内容 |
|---|---|
| フレームワーク | Next.js 16.3.5 (App Router) |
| 言語 | TypeScript 5 |
| UI | React 19、インラインスタイル中心（Tailwind CSS v4は globals.css のみ） |
| AI | Anthropic SDK (`@anthropic-ai/sdk ^0.127.0`) — `claude-sonnet-4-5` |
| 法令データ | e-Gov法令API (`https://laws.e-gov.go.jp/api/1`) |
| XMLパース | `fast-xml-parser ^5.11.1` |

#### ディレクトリ構成
```
niyari/
├── app/
│   ├── page.tsx          # メインUI（クライアントコンポーネント）
│   ├── layout.tsx        # Noto Sans JP フォント、メタデータ
│   ├── globals.css       # CSS変数（カラーパレット）+ Tailwind import
│   └── api/
│       ├── analyze/route.ts     # POST: Claude APIで条文分析
│       ├── law/fetch/route.ts   # GET: 法令名で検索・条文取得
│       └── law/random/route.ts  # GET: ランダム法令取得（3件同時）
├── components/
│   ├── SearchBar.tsx
│   ├── LawCard.tsx           # 条文表示 + 分析ボタン
│   ├── AnalysisResult.tsx    # タブ切替で矛盾/抜け穴/条例差異表示
│   ├── CategoryPanel.tsx
│   └── LoadingSpinner.tsx
└── lib/
    ├── claude.ts   # analyzeLaw() — Anthropic SDK呼び出し
    ├── egov.ts     # fetchLawList(), fetchArticles() — e-Gov API
    └── types.ts    # LawSummary, Article, LawDetail, AnalysisResult 等
```

#### デザインシステム
- **テーマ**: ダークモード専用（`#080808` 背景）
- **アクセントカラー**: Purple `#a855f7`
- **分析カテゴリ色**: 矛盾=`#f87171`、抜け穴=`#fb923c`、条例差異=`#60a5fa`
- **フォント**: Noto Sans JP（400/700）
- **スタイリング方針**: CSS変数（globals.css）+ インラインスタイル。Tailwindユーティリティクラスはほぼ未使用

#### Claude APIプロンプト設計
- **model**: `claude-sonnet-4-6`
- **max_tokens**: 2048
- **出力形式**: JSONのみ（`contradictions[]`, `loopholes[]`, `regional_differences[]`）
- **バリデーション**: regex `/\{[\s\S]*\}/` でJSONを抽出してパース

#### 環境変数
```
ANTHROPIC_API_KEY=<your_key>
```

#### 未完了タスク / 既知の課題
- [ ] モデルを `claude-sonnet-4-6` に更新（現在 `claude-sonnet-4-5`）
- [ ] e-Gov APIのレスポンスキャッシュ戦略の最適化（現在 `revalidate: 3600` はlawlistのみ）
- [ ] ランダム法令取得のリトライ上限が5回——失敗時UXの改善
- [ ] 検索結果が複数ヒットした場合の法令選択UIが簡易すぎる（スクロールリスト止まり）
- [ ] エラー表示のデザインは最小限——ユーザーへのフォールバック案内なし
- [ ] SEO / OGP対応未実装
- [ ] デプロイ先未決定（Vercel想定）
- [ ] `CategoryPanel.tsx` の内容未確認（要読み込み）

---

### 2. SciBloom — 科学論文ディスカバリーアプリ

**パス**: `/Users/koumi/projects/SciBloom`  
**ステータス**: 初期実装完了（機能多数）  
**デプロイ先**: Expo / Netlify（`netlify.toml`, `vercel.json` 両方あり）

#### 概要
科学論文（PubMed / arXiv / bioRxiv / medRxiv / CiNii / OpenAlex）を横断検索・パーソナライズ表示し、AIと論文について対話できるモバイル（+ Web）アプリ。

#### 技術スタック
| 項目 | 内容 |
|---|---|
| フレームワーク | Expo ~54.0.0 / React Native 0.81.4 |
| 言語 | TypeScript 5.9 |
| バックエンド | Supabase（認証・DB・Edge Functions） |
| AI | Supabase Edge Function経由でClaude API呼び出し |
| ナビゲーション | React Navigation v7（NativeStack） |
| その他 | AsyncStorage, SecureStore, expo-notifications, expo-image-picker |

#### 主要画面
```
HomeScreen         — 論文フィード（パーソナライズ済み）
DetailScreen       — 論文詳細 + AI質問
LibraryScreen      — 保存した論文
ChatScreen         — AIとのチャット
MessagesScreen     — ユーザー間メッセージ
NotificationsScreen
ProfileScreen / UserProfileScreen
SubscriptionScreen — サブスク管理
OnboardingScreen   — 初回インタレスト設定
```

#### サービス層
```
src/services/
├── ai.ts              # askAboutPaper() — Supabase Edge Function経由
├── arxiv.ts           # arXiv API
├── biorxiv.ts         # bioRxiv API
├── medrxiv.ts         # medRxiv API
├── pubmed.ts          # PubMed API
├── cinii.ts           # CiNii API
├── openalex.ts        # OpenAlex API
├── discovery.ts       # 横断検索ロジック
├── supabase.ts        # Supabaseクライアント
├── translate.ts       # 翻訳
├── translationCache.ts
├── aiUsage.ts         # AI使用量管理
├── ads.ts
├── image.ts
├── seenArticles.ts    # 既読管理
└── storage.ts
```

#### AI設計
- Edge Function URL: `https://pvxsjehbbajijwkkemkl.supabase.co/functions/v1/claude`
- 認証: `EXPO_PUBLIC_SUPABASE_ANON_KEY` でBearerトークン
- Edge Functionの実装はSupabaseダッシュボード側にある（このリポジトリ外）

#### 環境変数
```
EXPO_PUBLIC_SUPABASE_URL=https://pvxsjehbbajijwkkemkl.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<your_key>
```

#### 未完了タスク / 既知の課題
- [ ] Supabase Edge Functionの実装詳細は別途確認が必要（ローカルに `supabase/` ディレクトリあり）
- [ ] サブスクリプション機能の実装状況不明
- [ ] 広告実装（`ads.ts`, `WebAdBanner.tsx`）の完成度不明
- [ ] ユーザー間メッセージ機能の完成度不明

---

## 開発環境

| ツール | バージョン |
|---|---|
| OS | macOS (Darwin 25.2.0) |
| Shell | zsh |
| Node.js | プロジェクトごとに `package.json` 参照 |

### ディレクトリ構造
```
/Users/koumi/
├── projects/
│   ├── niyari/      # Next.js 法律分析ツール
│   └── SciBloom/    # Expo 科学論文アプリ
├── Claude🌊/
│   ├── CLAUDE.md    # 光海のグローバルルール（上記プロファイルの原本）
│   └── study_roadmap.md  # 編入ロードマップ
└── MyClaude/        # Claude Codeのキャッシュ・設定
```

---

## グローバル開発ルール（CLAUDE.mdより）

1. **環境変数は`.env`で管理**、コードへのハードコード禁止、`.gitignore`に追加必須
2. **大きな変更前にPlan提示 → 承認 → 実行**（無駄なコード生成を防ぐ）
3. **コードは書き終えたらフェーズ完了時に非表示**（トークン節約）
4. **進捗確認は「できたらEnterを押して」方式**
5. **Logic Pro構成案はThe 1975的な重層的質感を重視**（別プロジェクトで使用）

---

## 光海の中長期プラン（背景情報）

- **2026年4〜9月**: マネタイズに全集中（現フェーズ）
- **2026年10月**: 日本分析化学専門学校（通信制）入学
- **2028年夏**: 神戸大学 or 大阪公立大学 理学部への3年次編入試験
- 目的: 受験勉強に時間を使わず、通信制で自由を確保しながらマネタイズと進学を両立

---

## Codex CLIへの引き継ぎ注意点

1. **光海と呼ぶこと**（「ユーザー」「あなた」は不可）
2. **説明は丁寧だが敬語不要**、論理的な美しさを優先
3. **実装前にPlanを提示**、承認なしで大きな変更を進めない
4. **niyariのモデルは `claude-sonnet-4-6` 適用済み**（`lib/claude.ts:52`）
5. **SciBloomのAI呼び出しはSupabase Edge Function経由**（直接Anthropic APIではない）
6. **インラインスタイルがniyariの主要スタイリング手段**（Tailwindクラスに置き換えない）
7. `.env` ファイルはリポジトリに含まれていないため、初回セットアップ時に作成が必要
