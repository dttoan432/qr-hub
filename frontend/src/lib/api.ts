import { ApiError, type QrExtractResult, type QrItem, type QrMutationPayload } from '@/types/qr';

async function parseError(response: Response, fallbackMessage: string): Promise<ApiError> {
  try {
    const body = (await response.json()) as {
      error?: string;
      code?: string;
      details?: Record<string, string>;
    };
    return new ApiError(body.error || fallbackMessage, response.status, body.code || 'API_ERROR', body.details);
  } catch {
    return new ApiError(fallbackMessage, response.status, 'API_ERROR');
  }
}

function isValidQrItem(item: unknown): item is QrItem {
  if (!item || typeof item !== 'object') return false;
  const rec = item as Record<string, unknown>;
  return (
    (rec.type === 'personal' || rec.type === 'group') &&
    typeof rec.owner === 'string' &&
    rec.owner.trim().length > 0 &&
    typeof rec.bank === 'string' &&
    rec.bank.trim().length > 0 &&
    typeof rec.accountNumber === 'string' &&
    rec.accountNumber.trim().length > 0 &&
    typeof rec.qrImage === 'string' &&
    rec.qrImage.trim().length > 0
  );
}

export async function fetchQrs(signal?: AbortSignal): Promise<QrItem[]> {
  const response = await fetch('/api/qrs', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    throw await parseError(response, 'Không thể tải danh bạ QR. Vui lòng thử lại.');
  }

  const data: unknown = await response.json();
  const list = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as { items?: unknown }).items)
      ? (data as { items: unknown[] }).items
      : null;

  if (!list || !list.every(isValidQrItem)) {
    throw new ApiError('Dữ liệu danh bạ QR không hợp lệ.', 500, 'INVALID_PAYLOAD');
  }

  return list;
}

export async function extractQrFromImage(file: File, signal?: AbortSignal): Promise<QrExtractResult> {
  const form = new FormData();
  form.append('image', file);

  const response = await fetch('/api/extract-qr', {
    method: 'POST',
    body: form,
    signal,
  });

  if (!response.ok) {
    throw await parseError(response, 'Không thể phân tích ảnh QR.');
  }

  return (await response.json()) as QrExtractResult;
}

export async function createQr(payload: QrMutationPayload & { image: File }): Promise<QrItem> {
  const form = new FormData();
  form.append('owner', payload.owner.trim());
  form.append('bank', payload.bank.trim());
  form.append('accountNumber', payload.accountNumber.trim());
  form.append('type', payload.type);
  form.append('image', payload.image);

  const response = await fetch('/api/qrs', {
    method: 'POST',
    body: form,
  });

  if (!response.ok) {
    throw await parseError(response, 'Không thể thêm mã QR. Vui lòng thử lại.');
  }

  return (await response.json()) as QrItem;
}

export async function updateQr(id: string, payload: QrMutationPayload): Promise<QrItem> {
  const form = new FormData();
  form.append('owner', payload.owner.trim());
  form.append('bank', payload.bank.trim());
  form.append('accountNumber', payload.accountNumber.trim());
  form.append('type', payload.type);
  if (payload.image) {
    form.append('image', payload.image);
  }

  const response = await fetch(`/api/qrs/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: form,
  });

  if (!response.ok) {
    throw await parseError(response, 'Không thể cập nhật mã QR. Vui lòng thử lại.');
  }

  return (await response.json()) as QrItem;
}

export async function deleteQr(id: string): Promise<{ ok: boolean; id: string }> {
  const response = await fetch(`/api/qrs/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    throw await parseError(response, 'Không thể xóa mã QR. Vui lòng thử lại.');
  }

  if (response.status === 204) {
    return { ok: true, id };
  }

  return (await response.json()) as { ok: boolean; id: string };
}
