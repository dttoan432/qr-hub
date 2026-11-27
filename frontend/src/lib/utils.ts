import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { QrItem } from '@/types/qr';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function normalizeVietnamese(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, '');
}

export function normalizeSearchPhrase(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripSpaces(value: string): string {
  return value.replace(/\s+/g, '');
}

export function normalizeImageUrl(qrImage: string): string {
  if (!qrImage) return '';
  if (/^(https?:|blob:|data:)/i.test(qrImage)) return qrImage;
  return `/${qrImage.replace(/^\/+/, '')}`;
}

export function downloadFilename(item: Pick<QrItem, 'owner' | 'bank' | 'qrImage'>): string {
  const cleanPath = item.qrImage.split('?')[0] ?? '';
  const match = cleanPath.match(/\.(png|jpe?g|webp)$/i);
  const ext = match ? match[1].toLowerCase() : 'png';
  const safeOwner = item.owner.trim().replace(/[\\/:*?"<>|]/g, '_');
  const safeBank = item.bank.trim().replace(/[\\/:*?"<>|]/g, '_');
  return `${safeOwner}_${safeBank}.${ext}`;
}

export function urlWithoutQr(href: string = window.location.href): URL {
  const url = new URL(href);
  url.searchParams.delete('qr');
  return url;
}

export const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export function validateImageFile(file: File): string | null {
  const extOk = /\.(png|jpe?g|webp)$/i.test(file.name);
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type) && !extOk) {
    return 'Chỉ hỗ trợ ảnh PNG, JPG hoặc WebP (tối đa 10 MB).';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Ảnh vượt quá giới hạn 10 MB. Vui lòng chọn ảnh nhỏ hơn.';
  }
  return null;
}
