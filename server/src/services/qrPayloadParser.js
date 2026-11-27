import { lookupBankByBin, stripDiacritics } from '../data/bankCatalog.js';

const PLACEHOLDER_OWNERS = new Set(['', 'NA', 'N/A', 'NULL', 'NONE', 'USER', 'KHACH HANG', 'CUSTOMER']);

export function parseTLV(str) {
  if (!str || str.length < 4) return null;
  const result = {};
  let i = 0;
  while (i + 4 <= str.length) {
    const tag = str.slice(i, i + 2);
    const len = Number.parseInt(str.slice(i + 2, i + 4), 10);
    if (!/^\d{2}$/.test(tag) || Number.isNaN(len) || i + 4 + len > str.length) {
      return null;
    }
    result[tag] = str.slice(i + 4, i + 4 + len);
    i += 4 + len;
  }
  return i === str.length ? result : null;
}

function sanitizeOwnerCandidate(value) {
  if (!value) return null;
  const cleaned = String(value).replace(/[\x00-\x1F\x7F]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  if (PLACEHOLDER_OWNERS.has(stripDiacritics(cleaned).toUpperCase())) return null;
  return cleaned;
}

export function parseQrPayload(raw) {
  const empty = {
    format: null,
    bank: null,
    bankBin: null,
    accountNumber: null,
    owner: null,
    type: null,
    isGroupFund: false,
    sources: {},
  };
  if (!raw || typeof raw !== 'string') return empty;
  const text = raw.trim();

  // 1. EMVCo / VietQR payload (starts with 000201...)
  const tlv = parseTLV(text);
  if (tlv && tlv['00']) {
    const out = { ...empty, format: 'emvco', sources: {} };

    // Tag 38: NAPAS VietQR (GUID A000000727) — sub-tags inside 38.01 may appear in any order (e.g. ACB sends 01 before 00)
    if (tlv['38']) {
      const sub38 = parseTLV(tlv['38']);
      if (sub38?.['01']) {
        const ben = parseTLV(sub38['01']);
        if (ben) {
          if (ben['00']) {
            out.bankBin = ben['00'].trim();
            const matched = lookupBankByBin(out.bankBin);
            if (matched) {
              out.bank = matched.name;
              out.sources.bank = 'qr-bin';
            }
          }
          if (ben['01']) {
            out.accountNumber = ben['01'].trim();
            out.sources.accountNumber = 'qr-emvco';
          }
        }
      }
      if (!out.bank && /vnpay|A000000775/i.test(tlv['38'])) {
        out.bank = 'VNPay';
        out.sources.bank = 'qr-emvco';
      }
    }

    // Check merchant account tags 26..51 for non-NAPAS e-wallets (VNPay, MoMo, ZaloPay, Viettel Money, ShopeePay)
    if (!out.bank) {
      for (let t = 26; t <= 51; t++) {
        const val = tlv[String(t).padStart(2, '0')];
        if (!val) continue;
        if (/A000000775|vnpay/i.test(val)) {
          out.bank = 'VNPay';
          out.sources.bank = 'qr-emvco';
          const sub = parseTLV(val);
          if (!out.accountNumber && sub?.['01']) {
            out.accountNumber = sub['01'].trim();
            out.sources.accountNumber = 'qr-emvco';
          }
          break;
        }
        if (/momo/i.test(val)) {
          out.bank = 'MoMo';
          out.sources.bank = 'qr-emvco';
          break;
        }
        if (/zalopay/i.test(val)) {
          out.bank = 'ZaloPay';
          out.sources.bank = 'qr-emvco';
          break;
        }
        if (/viettel/i.test(val)) {
          out.bank = 'Viettel Money';
          out.sources.bank = 'qr-emvco';
          break;
        }
        if (/shopeepay|airpay/i.test(val)) {
          out.bank = 'ShopeePay';
          out.sources.bank = 'qr-emvco';
          break;
        }
      }
    }

    // Tag 59: Account / Merchant Owner Name
    const tag59 = sanitizeOwnerCandidate(tlv['59']);
    if (tag59) {
      out.owner = tag59;
      out.sources.owner = 'qr-tag59';
    }

    // Tag 62: Detect MoMo Group Fund (62.05 = MM_fund_detail or 62.03 starts with mp_)
    if (tlv['62']) {
      const sub62 = parseTLV(tlv['62']);
      const ref05 = sub62?.['05'] ?? '';
      const ref03 = sub62?.['03'] ?? '';
      if (/fund/i.test(ref05) || /MM_fund/i.test(ref05) || /^mp_/i.test(ref03)) {
        out.isGroupFund = true;
        out.type = 'group';
        out.sources.type = 'qr-tag62';
      }
    }

    if (!out.type && (out.bank || out.accountNumber)) {
      out.type = 'personal';
      out.sources.type = 'default';
    }
    return out;
  }

  // 2. Native MoMo personal transfer QR: 2|99|<phone>|<name>|<email>|...
  if (text.startsWith('2|99|')) {
    const parts = text.split('|');
    const acct = parts[2]?.trim() || null;
    const owner = sanitizeOwnerCandidate(parts[3]);
    return {
      format: 'momo-native',
      bank: 'MoMo',
      bankBin: null,
      accountNumber: acct,
      owner,
      type: 'personal',
      isGroupFund: false,
      sources: {
        bank: 'qr-momo',
        ...(acct ? { accountNumber: 'qr-momo' } : {}),
        ...(owner ? { owner: 'qr-momo' } : {}),
        type: 'default',
      },
    };
  }

  // 3. E-Wallet Deep Links / URIs
  const lower = text.toLowerCase();
  if (lower.includes('me.momo.vn') || lower.startsWith('momo://')) {
    const phoneMatch = text.match(/\b(0\d{9,10})\b/);
    return {
      ...empty,
      format: 'ewallet-uri',
      bank: 'MoMo',
      accountNumber: phoneMatch?.[1] ?? null,
      type: 'personal',
      sources: {
        bank: 'qr-uri',
        ...(phoneMatch ? { accountNumber: 'qr-uri' } : {}),
        type: 'default',
      },
    };
  }
  if (lower.includes('zalopay')) {
    return { ...empty, format: 'ewallet-uri', bank: 'ZaloPay', type: 'personal', sources: { bank: 'qr-uri', type: 'default' } };
  }
  if (lower.includes('vnpay')) {
    return { ...empty, format: 'ewallet-uri', bank: 'VNPay', type: 'personal', sources: { bank: 'qr-uri', type: 'default' } };
  }
  if (lower.includes('viettelpay') || lower.includes('viettelmoney')) {
    return { ...empty, format: 'ewallet-uri', bank: 'Viettel Money', type: 'personal', sources: { bank: 'qr-uri', type: 'default' } };
  }
  if (lower.includes('shopeepay') || lower.includes('airpay')) {
    return { ...empty, format: 'ewallet-uri', bank: 'ShopeePay', type: 'personal', sources: { bank: 'qr-uri', type: 'default' } };
  }

  return empty;
}
