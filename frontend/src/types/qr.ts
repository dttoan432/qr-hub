export type QrType = 'personal' | 'group';

export interface QrItem {
  id: string;
  type: QrType;
  bank: string;
  owner: string;
  accountNumber: string;
  qrImage: string;
}

export type ExtractionField = 'bank' | 'accountNumber' | 'owner' | 'type';

export interface QrExtractResult {
  detected: boolean;
  bank: string | null;
  bankBin: string | null;
  accountNumber: string | null;
  owner: string | null;
  type: QrType | null;
  rawPayload: string | null;
  extractedFields: ExtractionField[];
  sources: Partial<Record<ExtractionField, string>>;
  confidence: 'high' | 'medium' | 'low' | 'none';
  durationMs: number;
}

export interface QrMutationPayload {
  owner: string;
  bank: string;
  accountNumber: string;
  type: QrType;
  image?: File | null;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Record<string, string>;

  constructor(message: string, status: number, code = 'API_ERROR', details?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
