-- =============================================================================
-- 証憑自動読み取りツール 用 BizFlow スキーマ拡張
-- =============================================================================
-- 目的:
--   1. 証憑メタデータ管理用 evidences テーブルを新設
--   2. journal_entries に OCR 由来情報（source, status, confidence, evidence_id,
--      tax_rate, tax_amount）を追加
--   3. evidences 用 storage バケットへの参照
--
-- 適用先: BizFlow と同じ Supabase プロジェクト
-- 実行方法: Supabase SQL Editor もしくは supabase CLI で適用
-- =============================================================================

-- 1. 証憑テーブル ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS evidences (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  file_name     text NOT NULL,
  file_hash     text UNIQUE,                          -- SHA-256。重複投入防止
  storage_path  text NOT NULL,                        -- Supabase Storage 上のパス
  mime_type     text,
  size_bytes    bigint,
  uploaded_at   timestamptz NOT NULL DEFAULT now(),
  ocr_raw       jsonb,                                -- Gemini 生レスポンス
  parsed        jsonb,                                -- 構造化データ（取引日・金額・取引先・T番号など）
  status        text NOT NULL DEFAULT 'pending'      -- 'pending' | 'reviewed' | 'linked' | 'failed'
                CHECK (status IN ('pending', 'reviewed', 'linked', 'failed'))
);

CREATE INDEX IF NOT EXISTS evidences_status_idx ON evidences (status);
CREATE INDEX IF NOT EXISTS evidences_uploaded_at_idx ON evidences (uploaded_at DESC);

COMMENT ON TABLE evidences IS '証憑（領収書・請求書）メタデータと OCR 結果';
COMMENT ON COLUMN evidences.file_hash IS 'SHA-256。同一ファイルの二重投入を防ぐ';
COMMENT ON COLUMN evidences.parsed IS 'Gemini 抽出結果の構造化データ';
COMMENT ON COLUMN evidences.status IS 'pending=OCR完了/未確認, reviewed=ユーザー確認済, linked=仕訳投入済, failed=OCR失敗';

-- 2. journal_entries 拡張 ----------------------------------------------------

ALTER TABLE journal_entries
  ADD COLUMN IF NOT EXISTS source       text DEFAULT 'manual'
                                        CHECK (source IN ('manual', 'ocr', 'bank-import')),
  ADD COLUMN IF NOT EXISTS status       text DEFAULT 'confirmed'
                                        CHECK (status IN ('draft', 'confirmed')),
  ADD COLUMN IF NOT EXISTS confidence   numeric,
  ADD COLUMN IF NOT EXISTS evidence_id  bigint REFERENCES evidences(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS tax_rate     integer CHECK (tax_rate IN (0, 8, 10)),
  ADD COLUMN IF NOT EXISTS tax_amount   bigint;

CREATE INDEX IF NOT EXISTS journal_entries_evidence_id_idx ON journal_entries (evidence_id);
CREATE INDEX IF NOT EXISTS journal_entries_source_status_idx ON journal_entries (source, status);

COMMENT ON COLUMN journal_entries.source IS 'manual=手入力, ocr=証憑読み取りツール, bank-import=銀行明細取込';
COMMENT ON COLUMN journal_entries.status IS 'draft=ドラフト（要確認）, confirmed=確定';
COMMENT ON COLUMN journal_entries.confidence IS 'OCR/LLM 確信度（0.0〜1.0）';
COMMENT ON COLUMN journal_entries.tax_rate IS '税率（0=非課税, 8, 10）';

-- 3. RLS（暫定: 既存テーブルと同じく anon 全許可。本番化は別タスク）-------

ALTER TABLE evidences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "evidences anon all" ON evidences;
CREATE POLICY "evidences anon all"
  ON evidences
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- 4. Storage バケット --------------------------------------------------------
-- バケット 'evidences' を Supabase ダッシュボードまたは下記 SQL で作成。
-- public: false（署名付きURL経由でアクセス）

INSERT INTO storage.buckets (id, name, public)
VALUES ('evidences', 'evidences', false)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS（暫定: anon 全許可）
DROP POLICY IF EXISTS "evidences storage anon all" ON storage.objects;
CREATE POLICY "evidences storage anon all"
  ON storage.objects
  FOR ALL
  TO anon, authenticated
  USING (bucket_id = 'evidences')
  WITH CHECK (bucket_id = 'evidences');

-- =============================================================================
-- ロールバック用（参考）
-- =============================================================================
-- DROP POLICY IF EXISTS "evidences storage anon all" ON storage.objects;
-- DELETE FROM storage.buckets WHERE id = 'evidences';
-- ALTER TABLE journal_entries
--   DROP COLUMN IF EXISTS source,
--   DROP COLUMN IF EXISTS status,
--   DROP COLUMN IF EXISTS confidence,
--   DROP COLUMN IF EXISTS evidence_id,
--   DROP COLUMN IF EXISTS tax_rate,
--   DROP COLUMN IF EXISTS tax_amount;
-- DROP TABLE IF EXISTS evidences;
