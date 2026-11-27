import { performance } from 'node:perf_hooks';
import sharp from 'sharp';
import { matchBankInText, stripDiacritics } from '../data/bankCatalog.js';
import { decodeQrFromBuffer } from './qrDecoder.js';
import { parseQrPayload } from './qrPayloadParser.js';

export { parseQrPayload };

const BOILERPLATE_RE =
  /(vietqr|napas|vnpay|scan\s*(code|to)|quet\s*ma|chuyen\s*tien|thanh\s*toan|techcombank|vietcombank|vietinbank|vpbank|tpbank|mbbank|mb\s*bank|agribank|sacombank|hdbank|shinhan|momo|zalopay|tru\s*so|chi\s*nhanh|\bcn\b|hoi\s*so|tai\s*khoan|so\s*tai\s*khoan|ngan\s*hang|gop\s*quy|quy\s*nhom|minh\s*bach|co\s*the\s*quet|chap\s*nhan|nh\s*:)/i;

function normalizeAcct(s) {
  return String(s ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

function isBoilerplate(line) {
  return BOILERPLATE_RE.test(stripDiacritics(line).toLowerCase());
}

function lineMatchesAccount(line, acct) {
  if (!acct) return false;
  const cleanAcct = normalizeAcct(acct);
  const cleanLine = normalizeAcct(line);
  if (!cleanLine || cleanLine.length < 6) return false;
  if (cleanLine.includes(cleanAcct)) return true;

  const withoutLabel = line.replace(/T[a-zA-ZÀ-ỹ\s]+:/i, '').trim();
  const digitsOnly = withoutLabel.replace(/\D/g, '');
  if (/^\d+$/.test(cleanAcct) && digitsOnly.length >= cleanAcct.length - 2 && digitsOnly.length <= cleanAcct.length + 2) {
    let matches = 0;
    const minLen = Math.min(digitsOnly.length, cleanAcct.length);
    for (let i = 0; i < minLen; i++) {
      if (digitsOnly[i] === cleanAcct[i]) matches++;
    }
    if (matches / cleanAcct.length >= 0.7) return true;
  }
  return false;
}

function extractAllCapsName(line) {
  const cleaned = line
    .replace(/[|•·€©®™$%#*_~`^\\/<>[\]{}().,:;!?]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = cleaned.split(' ').filter(Boolean);
  const isUpperWord = (w) => /^[A-Z]{2,}$/.test(stripDiacritics(w));

  let best = [];
  let cur = [];
  for (const w of words) {
    if (isUpperWord(w)) {
      cur.push(w);
      if (cur.length > best.length) best = [...cur];
    } else {
      cur = [];
    }
  }
  return best.length >= 2 && best.length <= 6 ? best.join(' ') : null;
}

function extractMixedCaseName(line) {
  const cleaned = line.replace(/[|•·€©®™$%#*_~`^\\/<>[\]{}()]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (cleaned.length < 4 || cleaned.length > 60) return null;
  if (isBoilerplate(cleaned) || /^\d[\d\s-]+$/.test(cleaned)) return null;
  const words = cleaned.split(' ').filter((w) => /[A-Za-zÀ-ỹ]/.test(w));
  return words.length >= 2 && words.length <= 7 ? cleaned : null;
}

function extractAccountFromOcrLines(stripsResult) {
  for (const strip of stripsResult) {
    for (const line of strip.lines) {
      const labeled = line.match(/(?:s[ốo]\s*)?(?:t[àa]i\s*kho[ảa]n|stk)\s*[:#-]?\s*([A-Z0-9][A-Z0-9\s-]{5,24})/i);
      if (labeled) {
        const candidate = labeled[1].replace(/[\s-]+/g, '').trim();
        if (/^[A-Z0-9]{6,22}$/i.test(candidate) && /\d{5,}/.test(candidate)) {
          return candidate;
        }
      }
    }
  }
  for (const strip of stripsResult) {
    for (const line of strip.lines) {
      if (isBoilerplate(line)) continue;
      const trimmed = line.replace(/[^\d\s]/g, '').trim();
      const compact = trimmed.replace(/\s+/g, '');
      if (/^\d{8,19}$/.test(compact) && trimmed.length >= compact.length && line.replace(/[\d\s]/g, '').length <= 3) {
        return compact;
      }
    }
  }
  return null;
}

function pickOwnerFromStrips(stripsResult, acct, isGroupFund) {
  if (isGroupFund) {
    for (const strip of stripsResult) {
      const idx = strip.lines.findIndex((l) => lineMatchesAccount(l, acct));
      if (idx !== -1) {
        for (let j = idx + 1; j < strip.lines.length; j++) {
          const cand = strip.lines[j].trim();
          if (cand.length >= 3 && !isBoilerplate(cand) && !/^\d[\d\s-]+$/.test(cand)) {
            return { owner: cand, stripLabel: strip.label, mixedCase: true, reason: 'group-after-acct' };
          }
        }
      }
    }
  }

  for (const strip of stripsResult) {
    const idx = strip.lines.findIndex((l) => lineMatchesAccount(l, acct));
    if (idx > 0) {
      for (let j = idx - 1; j >= Math.max(0, idx - 3); j--) {
        const line = strip.lines[j];
        if (isBoilerplate(line)) continue;
        const caps = extractAllCapsName(line);
        if (caps) {
          return { owner: caps, stripLabel: strip.label, mixedCase: false, reason: 'caps-above-acct' };
        }
        const mixed = extractMixedCaseName(line);
        if (mixed) {
          return { owner: mixed, stripLabel: strip.label, mixedCase: true, reason: 'mixed-above-acct' };
        }
      }
    }
  }

  for (const strip of stripsResult) {
    for (const line of strip.lines) {
      if (isBoilerplate(line)) continue;
      const caps = extractAllCapsName(line);
      if (caps) {
        return { owner: caps, stripLabel: strip.label, mixedCase: false, reason: 'caps-fallback' };
      }
    }
  }

  return { owner: null, stripLabel: null, mixedCase: false, reason: null };
}

async function prepareStripBuffer(imageBuffer, rect, maxW = 1600, limitInputPixels = 40_000_000) {
  let pipe = sharp(imageBuffer, { limitInputPixels }).rotate();
  if (rect) {
    pipe = pipe.extract(rect);
    if (rect.width > maxW) {
      pipe = pipe.resize({ width: maxW });
    }
  } else {
    pipe = pipe.resize({ width: maxW, withoutEnlargement: true });
  }
  return pipe
    .grayscale()
    .normalize()
    .extend({ top: 32, bottom: 32, left: 32, right: 32, background: '#ffffff' })
    .png()
    .toBuffer();
}

export class QrExtractor {
  constructor({ ocrService, limitInputPixels = 40_000_000 }) {
    this.ocrService = ocrService;
    this.limitInputPixels = limitInputPixels;
  }

  async extract(imageBuffer) {
    const t0 = performance.now();

    // Stage 1: QR Decode
    const decoded = await decodeQrFromBuffer(imageBuffer, {
      limitInputPixels: this.limitInputPixels,
    });

    // Stage 2: Structured Payload Parsing
    const parsed = parseQrPayload(decoded.text);
    const sources = { ...parsed.sources };
    let bank = parsed.bank;
    let bankBin = parsed.bankBin;
    let accountNumber = parsed.accountNumber;
    let owner = parsed.owner;
    let type = parsed.type;
    let isGroupFund = parsed.isGroupFund;

    // Stage 3: Smart Region OCR when owner/bank/account missing OR group fund needs printed Vietnamese group title
    const needsOcr = !owner || !bank || !accountNumber || isGroupFund;
    if (needsOcr && this.ocrService) {
      const strips = [];
      if (decoded.position && decoded.width > 0 && decoded.height > 0) {
        const { topLeft, topRight, bottomLeft, bottomRight } = decoded.position;
        const ys = [topLeft.y, topRight.y, bottomLeft.y, bottomRight.y];
        const pad = Math.round(Math.min(decoded.width, decoded.height) * 0.015);
        const topY = Math.max(0, Math.floor(Math.min(...ys)) - pad);
        const botY = Math.min(decoded.height, Math.ceil(Math.max(...ys)) + pad);

        if (topY >= 30) {
          strips.push({
            label: 'top',
            buffer: await prepareStripBuffer(
              imageBuffer,
              { left: 0, top: 0, width: decoded.width, height: topY },
              1600,
              this.limitInputPixels
            ),
          });
        }
        if (decoded.height - botY >= 30) {
          strips.push({
            label: 'bottom',
            buffer: await prepareStripBuffer(
              imageBuffer,
              { left: 0, top: botY, width: decoded.width, height: decoded.height - botY },
              1600,
              this.limitInputPixels
            ),
          });
        }
      } else if (!decoded.text) {
        strips.push({
          label: 'full',
          buffer: await prepareStripBuffer(imageBuffer, null, 1400, this.limitInputPixels),
        });
      }

      if (strips.length > 0) {
        const primaryLang = isGroupFund ? 'vie' : 'eng';
        const stripsResult = [];
        for (const strip of strips) {
          const lines = await this.ocrService.recognize(primaryLang, strip.buffer);
          stripsResult.push({ label: strip.label, buffer: strip.buffer, lines });
        }

        const joinedText = stripsResult.flatMap((s) => s.lines).join('\n');
        const asciiJoined = stripDiacritics(joinedText).toLowerCase();

        if (!isGroupFund && /(gop quy|quy nhom)/i.test(asciiJoined)) {
          isGroupFund = true;
          type = 'group';
          sources.type = 'ocr';
        }

        if (!bank) {
          const matchedBank = matchBankInText(joinedText);
          if (matchedBank) {
            bank = matchedBank.name;
            sources.bank = `ocr-${primaryLang}`;
          }
        }

        if (!accountNumber) {
          const ocrAcct = extractAccountFromOcrLines(stripsResult);
          if (ocrAcct) {
            accountNumber = ocrAcct;
            sources.accountNumber = `ocr-${primaryLang}`;
          }
        }

        if (!owner || isGroupFund) {
          let picked = pickOwnerFromStrips(stripsResult, accountNumber, isGroupFund);

          if (primaryLang === 'eng' && picked.owner && (picked.mixedCase || isGroupFund)) {
            const targetStrip = stripsResult.find((s) => s.label === picked.stripLabel);
            if (targetStrip) {
              const vieLines = await this.ocrService.recognize('vie', targetStrip.buffer);
              const viePicked = pickOwnerFromStrips(
                [{ label: targetStrip.label, lines: vieLines }],
                accountNumber,
                isGroupFund
              );
              if (viePicked.owner) {
                picked = viePicked;
                owner = viePicked.owner;
                sources.owner = 'ocr-vie';
              }
            }
          }

          if ((!owner || isGroupFund) && picked.owner && !sources.owner?.startsWith('ocr-vie')) {
            owner = picked.owner;
            sources.owner = `ocr-${primaryLang}`;
          }
        }

        if (!type && (bank || accountNumber || owner)) {
          type = isGroupFund ? 'group' : 'personal';
          sources.type = isGroupFund ? 'ocr' : 'default';
        }
      }
    }

    const extractedFields = [];
    if (bank) extractedFields.push('bank');
    if (accountNumber) extractedFields.push('accountNumber');
    if (owner) extractedFields.push('owner');

    const detected = Boolean(decoded.text || extractedFields.length > 0);
    let confidence = 'none';
    if (extractedFields.length === 3 && decoded.text) confidence = 'high';
    else if (extractedFields.length >= 2) confidence = 'medium';
    else if (extractedFields.length === 1 || decoded.text) confidence = 'low';

    return {
      detected,
      bank: bank ?? null,
      bankBin: bankBin ?? null,
      accountNumber: accountNumber ?? null,
      owner: owner ?? null,
      type: type ?? null,
      rawPayload: decoded.text ?? null,
      extractedFields,
      sources,
      confidence,
      durationMs: Math.round(performance.now() - t0),
    };
  }
}
