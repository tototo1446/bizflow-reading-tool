import { GoogleGenAI, Type } from '@google/genai';
import { ACCOUNT_MAPPING_HINT } from './account-mapping';
import type { ParsedEvidence } from '@/types/bizflow';

const MODEL = 'gemini-2.5-flash';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error('GOOGLE_API_KEY が未設定。.env.local を確認してください。');
  }
  return new GoogleGenAI({ apiKey });
}

const SYSTEM_PROMPT = `
あなたは日本の経理業務に精通したアシスタント。
ユーザーがアップロードした証憑（領収書・請求書・通帳明細など）の画像/PDFから、
仕訳に必要な情報を構造化JSONで抽出する。

抽出ルール:
- transaction_date は YYYY-MM-DD 形式（年が和暦の場合は西暦に変換）。年の記載がない場合は null
- t_number は "T" で始まる13桁数字（^T\\d{13}$）。形式に合わなければ null
- amount_* は税込/税抜/税額を可能な限り分離して整数（円）で返す
- tax_rate は 8 / 10 / 0 のいずれか。判断不能なら null
- vendor_name は正式名称優先。法人格（株式会社等）は省略しない
- description は摘要欄向け。20文字程度で「取引先名 + 内容」形式
- suggested_debit_code / suggested_credit_code は accounts.code（"550" のような3桁文字列）
- confidence は 0.0〜1.0。読み取り精度の自信度
- notes は読み取り上の補足（曖昧な箇所、警告など）

${ACCOUNT_MAPPING_HINT}
`.trim();

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    document_type: {
      type: Type.STRING,
      enum: ['receipt', 'invoice', 'bank_statement', 'unknown'],
    },
    transaction_date: { type: Type.STRING, nullable: true },
    vendor_name: { type: Type.STRING, nullable: true },
    t_number: { type: Type.STRING, nullable: true },
    amount_total: { type: Type.NUMBER, nullable: true },
    amount_subtotal: { type: Type.NUMBER, nullable: true },
    tax_amount: { type: Type.NUMBER, nullable: true },
    tax_rate: { type: Type.NUMBER, nullable: true },
    description: { type: Type.STRING, nullable: true },
    suggested_debit_code: { type: Type.STRING, nullable: true },
    suggested_credit_code: { type: Type.STRING, nullable: true },
    confidence: { type: Type.NUMBER },
    notes: { type: Type.STRING, nullable: true },
  },
  required: ['document_type', 'confidence'],
};

export interface OcrInput {
  data: Buffer;
  mimeType: string;
}

export async function extractFromEvidence(
  input: OcrInput
): Promise<ParsedEvidence> {
  const ai = getClient();
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              data: input.data.toString('base64'),
              mimeType: input.mimeType,
            },
          },
          {
            text: 'この証憑から仕訳に必要な情報を抽出してJSONで返してください。',
          },
        ],
      },
    ],
    config: {
      systemInstruction: SYSTEM_PROMPT,
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.1,
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Geminiからレスポンスが返されませんでした');
  }

  const parsed = JSON.parse(text) as ParsedEvidence;
  return normalizeParsed(parsed);
}

function normalizeParsed(raw: ParsedEvidence): ParsedEvidence {
  return {
    document_type: raw.document_type ?? 'unknown',
    transaction_date: raw.transaction_date ?? null,
    vendor_name: raw.vendor_name?.trim() || null,
    t_number: validateTNumber(raw.t_number),
    amount_total: toIntOrNull(raw.amount_total),
    amount_subtotal: toIntOrNull(raw.amount_subtotal),
    tax_amount: toIntOrNull(raw.tax_amount),
    tax_rate: normalizeTaxRate(raw.tax_rate),
    description: raw.description?.trim() || null,
    suggested_debit_code: raw.suggested_debit_code ?? null,
    suggested_credit_code: raw.suggested_credit_code ?? null,
    confidence: typeof raw.confidence === 'number' ? raw.confidence : 0,
    notes: raw.notes?.trim() || null,
  };
}

function validateTNumber(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return /^T\d{13}$/.test(trimmed) ? trimmed : null;
}

function toIntOrNull(value: number | null | undefined): number | null {
  if (value == null || isNaN(value)) return null;
  return Math.round(value);
}

function normalizeTaxRate(value: number | null | undefined): 0 | 8 | 10 | null {
  if (value === 0 || value === 8 || value === 10) return value;
  return null;
}
