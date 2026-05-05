# 証憑自動読み取りツール

AI-OCR（Google Gemini）で証憑を自動データ化し、BizFlow（Supabase）へ仕訳として連携するWebアプリ。

## セットアップ

```bash
# 1. 依存インストール
npm install

# 2. 環境変数
cp .env.example .env.local
# .env.local を編集して各キーを設定

# 3. BizFlow Supabase に対してマイグレーションを適用
# Supabase ダッシュボード > SQL Editor で
# supabase/migrations/20260506_add_evidences_for_ocr.sql を実行

# 4. Storage バケット 'evidences' が作成されていることを確認
# （マイグレーションSQLに含まれている）

# 5. 開発サーバー起動
npm run dev
```

http://localhost:3000 にアクセス。

## 主要画面

- `/` トップ
- `/upload` 証憑アップロード（DnD・カメラ）
- `/review/[id]` OCR結果確認・仕訳投入

## ドキュメント

- `docs/SPEC.md` BizFlow連携仕様
- `docs/要件定義.md` 機能要件
- `docs/実装プラン.md` 実装プラン

## スクリプト

```bash
npm run dev        # 開発サーバー
npm run build      # プロダクションビルド
npm run typecheck  # 型チェック
npm run lint       # ESLint
```
