# BizFlow — 仕様書（連携アプリ開発用）

> 本ドキュメントは「証憑データ自動読み取りツール」など、外部連携アプリを開発する際の参照用に
> 現状の BizFlow の仕様をまとめたものです。
> 連携の主眼は **仕訳帳（journal_entries）・債権（receivables）・取引先（clients）への自動投入** です。

最終更新: 2026-05-06

---

## 1. プロダクト概要

- **名称**: BizFlow
- **種別**: 経営管理ダッシュボード（インボイス制度対応）
- **形態**: Webアプリ（SPA）
- **想定ユーザー**: 中小企業の経営管理担当者
- **主要ドメイン**: 取引先 / 債権 / 在庫 / 入金 / 会計（仕訳・試算表）/ 請求書・見積書 / 給与

### 主な機能領域

| 領域 | 機能 |
|------|------|
| ダッシュボード | 累計入金、未回収額、在庫アラート、インボイス対応状況 |
| 取引先 | 顧客一覧、T番号・適格/免税バッジ、検索・ソート |
| 債権 | 未回収・延滞・入金済の管理 |
| 在庫 | 品目一覧、カテゴリフィルタ、在庫ステータス |
| 入金（会計） | 入金概要、インボイス仕分け、仕訳帳、試算表 |
| 請求書/見積書 | 8%/10%税率切替、T番号自動付与、プレビュー、複数明細 |
| 給与 | 支給・控除内訳、手取り推移 |

---

## 2. 技術スタック

### フロントエンド
- **フレームワーク**: React 18 + Vite 6
- **UI**: 自前のスタイル（DESIGN SYSTEM "Fresh Teal"）+ lucide-react アイコン
- **チャート**: recharts 2.x
- **言語**: JavaScript（JSX、TypeScript未導入）

### バックエンド / データストア
- **BaaS**: Supabase（PostgreSQL + REST API + RLS）
- **認証**: 現状はテーブルベース（`profiles` テーブル）+ デモアカウント直書き（フロントの `LoginPage` 内）
  - **注意**: `supabase.auth` は使っておらず、`localStorage` に user オブジェクトを保存する独自フロー
- **ストレージ**: 未使用

### デプロイ
- 現状リポジトリ内にデプロイ設定（`vercel.json` 等）は無し。`npm run build` で `dist/` を出力する Vite ビルドのみ。

### ディレクトリ構成

```
BizFlow/
├── src/
│   ├── App.jsx              # 全コンポーネント・ページ・認証・ナビが入った単一ファイル（~1640行）
│   ├── main.jsx             # エントリーポイント
│   └── lib/
│       └── supabase.js      # Supabase クライアント生成
├── supabase/
│   ├── schema.sql           # スキーマ + Seed Data（マスター）
│   ├── migration_*.sql      # マイグレーション履歴
├── index.html
├── package.json
└── .env.local               # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
```

### 環境変数

| キー | 用途 |
|------|------|
| `VITE_SUPABASE_URL` | Supabase プロジェクトURL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon key（フロントから直接利用） |

---

## 3. データモデル（Supabase / PostgreSQL）

> すべてのテーブルで **RLS有効 + `anon` ロールに全操作許可** という非常に緩いポリシー。
> 連携アプリ側も anon key で読み書きできるが、本番運用ではポリシー強化が必要。

### 3.1 ER 概観

```
clients (取引先)
  └── receivables (債権) ── via client_id
                            └─ view: receivables_with_client

accounts (勘定科目マスタ)
  └── journal_entries (仕訳)
        ├─ debit_account_id  → accounts.id
        └─ credit_account_id → accounts.id

employees
  ├── salary_items
  └── salary_history

products
deposits
invoice_template_items
company_profile  (自社情報・T番号)
profiles         (認証用 — 将来 Supabase Auth 移行候補)
```

### 3.2 テーブル詳細

#### `clients` — 取引先

| カラム | 型 | 説明 |
|--------|------|------|
| `id` | bigint PK (identity) | 主キー |
| `name` | text | 正式名称 |
| `abbr` | text | 略称 |
| `industry` | text | 業種 |
| `contact` | text | 担当者名 |
| `phone` | text | 電話番号 |
| `revenue` | bigint | 取引額累計 |
| `status` | text | `active` / `inactive` |
| `color` | text | 表示色（hex） |
| `t_no` | text | **適格請求書発行事業者登録番号（T番号）** |
| `invoice_registered` | boolean | 適格事業者かどうか |

#### `receivables` — 債権

| カラム | 型 | 説明 |
|--------|------|------|
| `id` | text PK | 例: `INV-2026-001` |
| `client_id` | bigint FK→clients | 取引先 |
| `amount` | bigint | 金額 |
| `due` | date | 支払期日 |
| `status` | text | `collected` / `uncollected` / `overdue` |
| `t_no` | text | T番号スナップショット |
| `registered` | boolean | インボイス登録事業者かのスナップショット |

ビュー `receivables_with_client` で `client` 名つきで参照される。

#### `accounts` — 勘定科目マスタ（18科目）

| カラム | 型 | 説明 |
|--------|------|------|
| `id` | bigint PK | |
| `code` | text UNIQUE | 例: `101`, `401`, `510` |
| `name` | text | 例: `現金`, `売上高`, `給与手当` |
| `category` | text | `asset` / `liability` / `equity` / `revenue` / `expense` |
| `sort_order` | integer | 表示順 |

**現行マスタ（連携時はこの ID/コードに合わせる）:**

| id | code | name | category |
|----|------|------|----------|
| 1 | 101 | 現金 | asset |
| 2 | 102 | 普通預金 | asset |
| 3 | 110 | 売掛金 | asset |
| 4 | 120 | 商品 | asset |
| 5 | 201 | 買掛金 | liability |
| 6 | 202 | 未払金 | liability |
| 7 | 210 | 預り金 | liability |
| 8 | 301 | 資本金 | equity |
| 9 | 401 | 売上高 | revenue |
| 10 | 410 | 受取利息 | revenue |
| 11 | 501 | 仕入高 | expense |
| 12 | 510 | 給与手当 | expense |
| 13 | 520 | 法定福利費 | expense |
| 14 | 530 | 旅費交通費 | expense |
| 15 | 540 | 通信費 | expense |
| 16 | 550 | 消耗品費 | expense |
| 17 | 560 | 支払手数料 | expense |
| 18 | 570 | 地代家賃 | expense |

#### `journal_entries` — 仕訳帳（**証憑読み取りツールの主要連携先**）

| カラム | 型 | 説明 |
|--------|------|------|
| `id` | bigint PK (identity) | |
| `entry_date` | date NOT NULL | 取引日 |
| `entry_no` | text UNIQUE | 伝票No 例: `JE-2026-001` |
| `description` | text | 摘要 |
| `debit_account_id` | bigint FK→accounts | 借方 |
| `credit_account_id` | bigint FK→accounts | 貸方 |
| `amount` | bigint NOT NULL | 金額（円・整数） |
| `created_at` | timestamptz | 作成日時 |

> 単一仕訳（1借方 / 1貸方 / 単一金額）モデル。複合仕訳はサポートしていない。
> 連携時に複合仕訳が必要なら、複数行に分割して登録する。

#### `products` — 在庫

| カラム | 型 | 備考 |
|--------|------|------|
| `id` | text PK | 例: `PRD-001` |
| `name`, `cat`, `unit` | text | |
| `stock` | integer | |
| `price` | bigint | |
| `status` | text | `ok` / `low` / `out` |

#### `deposits` — 入金推移（月次）

`m`(月名), `amt`(月額), `cum`(累計), `sort_order`

#### `employees` / `salary_items` / `salary_history`

給与画面用。1名分のサンプルのみ。

#### `invoice_template_items` — 請求書テンプレ品目

`name`, `qty`, `unit_price`, `tax_rate` (8 or 10), `sort_order`

#### `company_profile` — 自社情報

`name`, `t_no`, `address`, `tel`（請求書ヘッダーに利用）

#### `profiles` — 認証用（独自）

`email`, `password`(平文), `display_name`
※現状はフロントに **デモアカウントが直書き**（`admin@bizflow.jp` / `password123`）。`profiles` 自体はほぼ未使用。

---

## 4. アプリ内部の設計

### 4.1 画面（ナビ項目）

`src/App.jsx` の `navItems`:

| key | label | コンポーネント |
|-----|-------|----------------|
| `dashboard` | ダッシュボード | `DashboardPage` |
| `clients` | 取引先 | `ClientsPage` |
| `receivables` | 債権 | `ReceivablesPage` |
| `invoice` | 請求書/見積書 | `InvoiceCreatePage` |
| `inventory` | 在庫 | `InventoryPage` |
| `accounting` | 入金 | `AccountingPage` |
| `payroll` | 給与 | `PayrollPage` |

### 4.2 データフェッチ

`useSupabaseData()`（`App.jsx`）が起動時に全テーブルを並列フェッチし、`App` ステートに保持。
各ページコンポーネントには props でスライスして渡す。
**ライブ更新（realtime subscription）は未使用**。仕訳追加などはローカルステート（`localEntries`）で楽観的に追加するのみ。

### 4.3 仕訳登録の現フロー（参考）

`AccountingPage` 内 `handleJeSubmit`:

```js
const nextNo = `JE-${YYYY}-${(entries.length + 1).padStart(3, '0')}`;
await supabase.from('journal_entries').insert({
  entry_date,
  entry_no: nextNo,
  description,
  debit_account_id: Number,
  credit_account_id: Number,
  amount: Number,
}).select();
```

連携アプリ側もこの形式で `insert` すれば良い。

---

## 5. 連携アプリ（証憑読み取りツール）向けガイド

### 5.1 想定ユースケース

1. ユーザーが領収書 / 請求書 / 通帳明細などをアップロード
2. OCR / LLM で **取引日・金額・摘要・取引先・推定勘定科目** を抽出
3. BizFlow の Supabase に対し、以下のいずれかを書き込む:
   - `journal_entries` への仕訳投入（**メイン**）
   - `clients` への新規取引先登録（T番号自動取得連携も可）
   - `receivables` への請求書登録

### 5.2 接続方法（推奨）

#### 案A: Supabase REST/JS SDK 直接利用（最短）

- `SUPABASE_URL` と `SUPABASE_SERVICE_ROLE_KEY`（または anon key）で接続
- 現行 RLS は anon 全許可のため anon key でも書き込める
- ただし **本番では Service Role Key + サーバーサイド経由** 推奨

```ts
import { createClient } from '@supabase/supabase-js';
const sb = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

await sb.from('journal_entries').insert({
  entry_date: '2026-05-01',
  entry_no: 'JE-2026-XXX',          // ユニーク必須
  description: '〇〇商事 文房具購入（領収書#1234）',
  debit_account_id: 16,              // 消耗品費
  credit_account_id: 1,              // 現金
  amount: 3300,
});
```

#### 案B: BizFlow 側に API 層を新設（将来推奨）

- 現状フロント直接アクセス型のため、連携前に BizFlow に Edge Function or Next.js API を追加
- 認証・バリデーション・伝票No 採番・重複チェックを集約

### 5.3 採番ルール

- `entry_no` は UNIQUE。連携アプリは衝突を避けるため、自前のプレフィックスを使うのが安全
  - 例: `JE-OCR-2026-0001`, `JE-AUTO-2026-0001`
- 既存ロジックは `entries.length + 1` で連番化しているだけなので競合リスクあり。連携時はタイムスタンプ + UUID 末尾などで一意性を担保すること

### 5.4 勘定科目の推定マッピング（参考）

OCR/LLM 抽出時のヒントとして:

| 証憑の特徴 | 推定借方 | 推定貸方 |
|-----------|---------|---------|
| 文房具・少額消耗品 | 消耗品費(550) | 現金(101) or 普通預金(102) |
| タクシー / 電車 / 宿泊 | 旅費交通費(530) | 現金(101) |
| 携帯・通信費 | 通信費(540) | 普通預金(102) |
| オフィス賃料 | 地代家賃(570) | 普通預金(102) |
| 仕入 | 仕入高(501) | 買掛金(201) or 現金 |
| 売上請求書発行 | 売掛金(110) | 売上高(401) |
| 売掛金回収 | 普通預金(102) | 売掛金(110) |
| 給与支払 | 給与手当(510) | 普通預金(102) |
| 振込手数料 | 支払手数料(560) | 普通預金(102) |

### 5.5 取引先（clients）連携

- 抽出した取引先名から `clients` を `name` or `abbr` で曖昧検索
- ヒットしない場合は新規登録 or 候補提示でユーザー確認
- T番号（`T` + 13桁）を抽出できれば `t_no` と `invoice_registered=true` を同時セット
- T番号の形式: `^T\d{13}$`（例: `T1234567890123`）

### 5.6 請求書（receivables）連携

- 自社発行請求書の場合は `receivables` に `id`（任意フォーマット）, `client_id`, `amount`, `due`, `status='uncollected'`, T番号スナップショットをセット
- 受領請求書（買掛）の場合は `journal_entries` に `仕入高 / 買掛金` で計上するのが現モデル（`payables` テーブルは未存在）

### 5.7 必要になりそうなスキーマ拡張

連携アプリ側でデータ精度を上げるなら、BizFlow 側に下記追加を検討:

| 追加候補 | 理由 |
|---------|------|
| `journal_entries.source` | `manual` / `ocr` / `bank-import` などの出所識別 |
| `journal_entries.evidence_url` | 証憑画像/PDFの保管先（Supabase Storage） |
| `journal_entries.confidence` | OCR/LLM の確信度 |
| `journal_entries.status` | `draft` / `confirmed` — 自動投入分のレビュー用 |
| `evidences` テーブル | 証憑メタ（ファイル名、ハッシュ、種別、紐付く `journal_entry_id`） |
| `payables` テーブル | 買掛管理を `receivables` と対称に |

### 5.8 注意点 / 既知の制約

- **複合仕訳が表現できない**（1借方/1貸方のみ）。源泉所得税付き給与など複数行になるケースは複数の `journal_entries` に分割する
- **税額管理が `tax_rate` カラムを持っていない**（`invoice_template_items` のみ持つ）。仕訳側に税率/税額カラムを増やすか、摘要に書き込む等のローカル運用が必要
- **RLSが anon 全許可**。連携アプリのキー漏洩 = 全ユーザーデータへのアクセスになるため、本連携前にRLS整備必須
- **マルチテナント未対応**。`profiles` がいるが各テーブルに `user_id` / `tenant_id` 列がない
- **ローカルステート楽観更新**のため、別クライアントが同時に書き込むと UI が即時反映されない
- **認証が独自フロー**で `localStorage` ベース。連携アプリのユーザーセッション共有はできない
- **タイムゾーン**: `entry_date` は date 型。タイムスタンプは `created_at` のみ。JST 前提

---

## 6. 推奨インテグレーション設計

```
┌─────────────────────┐
│ 証憑読み取りツール     │
│  (OCR + LLM)        │
└──────────┬──────────┘
           │ 1. 証憑アップロード（PDF/画像）
           │ 2. OCR → 構造化（取引日/金額/摘要/取引先/T番号）
           │ 3. 勘定科目推定（accounts.code に解決）
           │ 4. ドラフト仕訳生成
           ▼
┌─────────────────────┐
│  BizFlow API 層      │  ← 推奨: Supabase Edge Function or Next.js Route
│  (採番・検証・RLS)    │
└──────────┬──────────┘
           │ status='draft' で投入
           ▼
┌─────────────────────┐
│  Supabase            │
│  - journal_entries   │
│  - clients           │
│  - evidences (新規)  │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  BizFlow UI          │  ← ドラフトをレビュー → confirm で確定
│  仕訳帳画面に          │
│  ドラフトバッジ表示      │
└─────────────────────┘
```

---

## 7. 連携時の最小チェックリスト

- [ ] Supabase URL / Key の共有方式を決める（Service Role Key はサーバーサイドのみ）
- [ ] `entry_no` の採番方針合意（プレフィックス分離 or 中央採番API）
- [ ] `accounts` マスタの ID 固定（連携アプリ側でハードコードする場合）
- [ ] T番号の形式バリデーション（`^T\d{13}$`）
- [ ] スキーマ拡張（`source`, `evidence_url`, `status`）の実施可否
- [ ] RLS ポリシーの本番化（anon 全許可からの脱却）
- [ ] BizFlow 側にドラフト仕訳のレビュー UI を追加するかどうか
- [ ] 証憑ファイルの保管先（Supabase Storage バケット作成）
- [ ] エラー時のリトライ・冪等性（同じ証憑を二重投入しない仕組み）

---

## 付録 A. 主要ファイル参照

- スキーマ: `supabase/schema.sql:1`
- Supabase クライアント: `src/lib/supabase.js:1`
- 全画面定義: `src/App.jsx:1`
- 仕訳登録ロジック: `src/App.jsx:574`
- データフェッチ: `src/App.jsx:25`
- ナビゲーション定義: `src/App.jsx:1497`

## 付録 B. デモアカウント

- メール: `admin@bizflow.jp`
- パスワード: `password123`
- 注意: フロント直書き。連携アプリの認証には使わないこと。
