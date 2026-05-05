// 国税庁 適格請求書発行事業者公表 Web-API クライアント
// docs: https://www.invoice-kohyo.nta.go.jp/web-api/
//
// API仕様:
//   GET https://web-api.invoice.nta.go.jp/api/1/num
//     ?id={APP_ID}            アプリケーションID（事前申請で発行）
//     &number={T_NUMBER}      "T" を除いた13桁
//     &type=21                21=JSON, 20=XML
//     &history=0              0=最新, 1=履歴含む
//
// `NTA_INVOICE_API_KEY` が未設定の場合はモックレスポンスを返す（開発便宜）

import { T_NUMBER_REGEX } from './account-mapping';

export interface NtaQualifiedInvoiceIssuer {
  /** "T" 込みの登録番号 */
  registratedNumber: string;
  /** 公表名称（個人事業主の場合は氏名） */
  name: string;
  /** 法人/個人 */
  kind: 'corporation' | 'individual' | 'unknown';
  /** 所在地 */
  address: string | null;
  /** 登録年月日 YYYY-MM-DD */
  registrationDate: string | null;
  /** 取消年月日 YYYY-MM-DD or null */
  disposalDate: string | null;
  /** 失効年月日 YYYY-MM-DD or null */
  expireDate: string | null;
  /** 現在有効か */
  isActive: boolean;
  /** モック応答かどうか */
  mocked: boolean;
}

export interface NtaLookupResult {
  found: boolean;
  issuer: NtaQualifiedInvoiceIssuer | null;
  message?: string;
}

const NTA_BASE = 'https://web-api.invoice.nta.go.jp/api/1';

export async function lookupByTNumber(tNumber: string): Promise<NtaLookupResult> {
  const trimmed = tNumber.trim();
  if (!T_NUMBER_REGEX.test(trimmed)) {
    return { found: false, issuer: null, message: 'T番号の形式が不正' };
  }
  const numberOnly = trimmed.slice(1); // "T" を除く

  const apiKey = process.env.NTA_INVOICE_API_KEY;
  if (!apiKey) {
    return mockResult(trimmed);
  }

  const url = new URL(`${NTA_BASE}/num`);
  url.searchParams.set('id', apiKey);
  url.searchParams.set('number', numberOnly);
  url.searchParams.set('type', '21');
  url.searchParams.set('history', '0');

  let res: Response;
  try {
    res = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
  } catch (err) {
    return {
      found: false,
      issuer: null,
      message: `NTA API 接続失敗: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  if (!res.ok) {
    return {
      found: false,
      issuer: null,
      message: `NTA API エラー: HTTP ${res.status}`,
    };
  }

  const data = (await res.json()) as NtaApiResponse;
  return parseNtaResponse(data, trimmed);
}

// ---- internal types -------------------------------------------------------

interface NtaApiResponse {
  count?: number;
  divideNumber?: number;
  divideSize?: number;
  announcement?: NtaAnnouncement[];
}

interface NtaAnnouncement {
  registratedNumber?: string;
  process?: string;
  correct?: string;
  kind?: string; // "1"=法人, "2"=個人
  country?: string;
  latest?: string;
  registrationDate?: string;
  updateDate?: string;
  disposalDate?: string;
  expireDate?: string;
  address?: string;
  // 法人
  name?: string;
  // 個人
  lastName?: string;
  firstName?: string;
}

function parseNtaResponse(
  data: NtaApiResponse,
  registratedNumber: string
): NtaLookupResult {
  const announcement = data.announcement?.[0];
  if (!announcement) {
    return {
      found: false,
      issuer: null,
      message: '該当する登録情報が見つかりませんでした',
    };
  }

  const kind: NtaQualifiedInvoiceIssuer['kind'] =
    announcement.kind === '1' ? 'corporation' : announcement.kind === '2' ? 'individual' : 'unknown';

  const name =
    announcement.name?.trim() ||
    [announcement.lastName, announcement.firstName].filter(Boolean).join(' ').trim() ||
    '(名称不明)';

  const disposalDate = nullIfEmpty(announcement.disposalDate);
  const expireDate = nullIfEmpty(announcement.expireDate);

  const today = new Date().toISOString().slice(0, 10);
  const isActive =
    !disposalDate &&
    !expireDate &&
    (!announcement.registrationDate || announcement.registrationDate <= today);

  return {
    found: true,
    issuer: {
      registratedNumber,
      name,
      kind,
      address: nullIfEmpty(announcement.address),
      registrationDate: nullIfEmpty(announcement.registrationDate),
      disposalDate,
      expireDate,
      isActive,
      mocked: false,
    },
  };
}

function nullIfEmpty(value: string | undefined | null): string | null {
  if (!value) return null;
  const t = value.trim();
  return t.length > 0 ? t : null;
}

function mockResult(tNumber: string): NtaLookupResult {
  return {
    found: true,
    issuer: {
      registratedNumber: tNumber,
      name: '(モック) 株式会社サンプル',
      kind: 'corporation',
      address: '東京都千代田区霞が関1-1-1',
      registrationDate: '2023-10-01',
      disposalDate: null,
      expireDate: null,
      isActive: true,
      mocked: true,
    },
    message: 'NTA_INVOICE_API_KEY 未設定のためモック応答を返しています',
  };
}
