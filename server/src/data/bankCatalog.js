// Complete Vietnamese Bank & E-Wallet Catalog (76 official NAPAS/VietQR BINs + E-Wallets)
// Canonical display names are reconciled 1:1 with frontend/src/lib/banks.ts.

export const BANK_CATALOG = Object.freeze([
  // --- E-Wallets & Payment Intermediaries ---
  { name: 'MoMo', category: 'ewallet', bins: ['971025'], codes: ['MOMO'], aliases: ['momo', 'vi momo', 'nh: momo', 'gop quy tren momo', 'me.momo.vn'] },
  { name: 'VNPay', category: 'ewallet', bins: [], codes: ['VNPAY'], aliases: ['vnpay', 'vnpay-qr', 'vnpayqr', 'vi vnpay'] },
  { name: 'ZaloPay', category: 'ewallet', bins: ['971101'], codes: ['ZALOPAY'], aliases: ['zalopay', 'zalo pay', 'vi zalopay', 'social.zalopay.vn'] },
  { name: 'Viettel Money', category: 'ewallet', bins: ['971005'], codes: ['VTLMONEY'], aliases: ['viettel money', 'viettelmoney', 'viettelpay', 'viettel pay'] },
  { name: 'ShopeePay', category: 'ewallet', bins: [], codes: ['SHOPEEPAY'], aliases: ['shopeepay', 'shopee pay', 'airpay'] },
  { name: 'VNPT Money', category: 'ewallet', bins: ['971011'], codes: ['VNPTMONEY'], aliases: ['vnpt money', 'vnptmoney', 'vnpt pay', 'vnptpay'] },
  { name: 'MobiFone Money', category: 'ewallet', bins: ['971032'], codes: ['MVAS'], aliases: ['mobifone money', 'mobifone pay', 'mvas'] },

  // --- Major Domestic, Digital & Foreign Banks in Vietnam ---
  { name: 'Vietcombank', category: 'bank', bins: ['970436'], codes: ['VCB'], aliases: ['vietcombank', 'vcb', 'ngoai thuong'] },
  { name: 'Techcombank', category: 'bank', bins: ['970407'], codes: ['TCB'], aliases: ['techcombank', 'tcb', 'ky thuong'] },
  { name: 'VietinBank', category: 'bank', bins: ['970415'], codes: ['CTG', 'ICB'], aliases: ['vietinbank', 'vietin', 'vietnbank', 'ctg', 'icb', 'cong thuong'] },
  { name: 'BIDV', category: 'bank', bins: ['970418'], codes: ['BIDV'], aliases: ['bidv', 'dau tu va phat trien'] },
  { name: 'Agribank', category: 'bank', bins: ['970405'], codes: ['VBA'], aliases: ['agribank', 'vba', 'nong nghiep'] },
  { name: 'ACB', category: 'bank', bins: ['970416'], codes: ['ACB'], aliases: ['acb', 'a chau'] },
  { name: 'MB Bank', category: 'bank', bins: ['970422'], codes: ['MB', 'MBB'], aliases: ['mb bank', 'mbbank', 'ngan hang quan doi', 'quan doi'] },
  { name: 'VPBank', category: 'bank', bins: ['970432'], codes: ['VPB'], aliases: ['vpbank', 'vp bank', 'vpbonk', 'vpb', 'thinh vuong'] },
  { name: 'TPBank', category: 'bank', bins: ['970423'], codes: ['TPB'], aliases: ['tpbank', 'tp bank', 'tpb', 'tien phong'] },
  { name: 'Sacombank', category: 'bank', bins: ['970403'], codes: ['STB'], aliases: ['sacombank', 'stb', 'sai gon thuong tin'] },
  { name: 'VIB', category: 'bank', bins: ['970441'], codes: ['VIB'], aliases: ['vib', 'quoc te viet nam'] },
  { name: 'HDBank', category: 'bank', bins: ['970437'], codes: ['HDB'], aliases: ['hdbank', 'hd bank', 'hdb'] },
  { name: 'SHB', category: 'bank', bins: ['970443'], codes: ['SHB'], aliases: ['shb', 'sai gon ha noi'] },
  { name: 'MSB', category: 'bank', bins: ['970426'], codes: ['MSB'], aliases: ['msb', 'hang hai', 'maritime bank'] },
  { name: 'OCB', category: 'bank', bins: ['970448'], codes: ['OCB'], aliases: ['ocb', 'phuong dong'] },
  { name: 'Eximbank', category: 'bank', bins: ['970431'], codes: ['EIB'], aliases: ['eximbank', 'eib', 'xuat nhap khau'] },
  { name: 'SeABank', category: 'bank', bins: ['970440'], codes: ['SEAB'], aliases: ['seabank', 'sea bank', 'dong nam a'] },
  { name: 'LPBank', category: 'bank', bins: ['970449'], codes: ['LPB'], aliases: ['lpbank', 'loc phat', 'lienvietpostbank', 'lien viet'] },
  { name: 'Nam A Bank', category: 'bank', bins: ['970428'], codes: ['NAB'], aliases: ['nam a bank', 'namabank', 'nab'] },
  { name: 'Cake by VPBank', category: 'bank', bins: ['546034'], codes: ['CAKE'], aliases: ['cake by vpbank', 'cake'] },
  { name: 'Ubank by VPBank', category: 'bank', bins: ['546035'], codes: ['UBANK'], aliases: ['ubank by vpbank', 'ubank'] },
  { name: 'Timo', category: 'bank', bins: ['963388'], codes: ['TIMO'], aliases: ['timo', 'timo digital'] },
  { name: 'TNEX', category: 'bank', bins: ['963326'], codes: ['TNEX'], aliases: ['tnex', 'tnex by msb'] },
  { name: 'Bac A Bank', category: 'bank', bins: ['970409'], codes: ['BAB'], aliases: ['bac a bank', 'bacabank', 'bab'] },
  { name: 'ABBank', category: 'bank', bins: ['970425'], codes: ['ABB'], aliases: ['abbank', 'ab bank', 'an binh'] },
  { name: 'VietBank', category: 'bank', bins: ['970433'], codes: ['VIETBANK'], aliases: ['vietbank', 'viet bank'] },
  { name: 'VietABank', category: 'bank', bins: ['970427'], codes: ['VAB'], aliases: ['vietabank', 'viet a bank', 'vab'] },
  { name: 'KienlongBank', category: 'bank', bins: ['970452'], codes: ['KLB'], aliases: ['kienlongbank', 'kien long', 'klb'] },
  { name: 'BaoViet Bank', category: 'bank', bins: ['970438'], codes: ['BVB'], aliases: ['baoviet bank', 'baovietbank', 'bao viet'] },
  { name: 'Saigonbank', category: 'bank', bins: ['970400'], codes: ['SGICB'], aliases: ['saigonbank', 'saigon bank', 'sgicb'] },
  { name: 'PGBank', category: 'bank', bins: ['970430'], codes: ['PGB'], aliases: ['pgbank', 'pg bank', 'pgb'] },
  { name: 'NCB', category: 'bank', bins: ['970419'], codes: ['NCB'], aliases: ['ncb', 'quoc dan'] },
  { name: 'BVBank', category: 'bank', bins: ['970454'], codes: ['VCCB'], aliases: ['bvbank', 'vietcapitalbank', 'ban viet', 'vccb'] },
  { name: 'PVcomBank', category: 'bank', bins: ['970412'], codes: ['PVCB'], aliases: ['pvcombank', 'pvcb', 'dai chung'] },
  { name: 'PVcomBank Pay', category: 'bank', bins: ['971133'], codes: ['PVDB'], aliases: ['pvcombank pay', 'pvdb'] },
  { name: 'Vikki Bank', category: 'bank', bins: ['970406'], codes: ['VIKKI'], aliases: ['vikki bank', 'vikki', 'donga bank', 'dong a'] },
  { name: 'MBV', category: 'bank', bins: ['970414'], codes: ['MBV'], aliases: ['mbv', 'oceanbank', 'dai duong'] },
  { name: 'VCBNeo', category: 'bank', bins: ['970444'], codes: ['CBB'], aliases: ['vcbneo', 'cbbank', 'cb bank'] },
  { name: 'GPBank', category: 'bank', bins: ['970408'], codes: ['GPB'], aliases: ['gpbank', 'gp bank', 'dau khi toan cau'] },
  { name: 'SCB', category: 'bank', bins: ['970429'], codes: ['SCB'], aliases: ['scb', 'ngan hang sai gon'] },
  { name: 'Co-opBank', category: 'bank', bins: ['970446'], codes: ['COOPBANK'], aliases: ['coopbank', 'co-opbank', 'hop tac xa'] },
  { name: 'VBSP', category: 'bank', bins: ['999888'], codes: ['VBSP'], aliases: ['vbsp', 'chinh sach xa hoi'] },
  { name: 'UOB', category: 'bank', bins: ['970458'], codes: ['UOB'], aliases: ['uob', 'united overseas'] },
  { name: 'Shinhan Bank', category: 'bank', bins: ['970424'], codes: ['SHBVN'], aliases: ['shinhan bank', 'shinhan', 'shbvn'] },
  { name: 'Woori Bank', category: 'bank', bins: ['970457'], codes: ['WVN'], aliases: ['woori bank', 'woori'] },
  { name: 'HSBC', category: 'bank', bins: ['458761'], codes: ['HSBC'], aliases: ['hsbc'] },
  { name: 'Standard Chartered', category: 'bank', bins: ['970410'], codes: ['SCVN'], aliases: ['standard chartered', 'scvn'] },
  { name: 'CIMB', category: 'bank', bins: ['422589'], codes: ['CIMB'], aliases: ['cimb'] },
  { name: 'Public Bank', category: 'bank', bins: ['970439'], codes: ['PBVN'], aliases: ['public bank', 'pbvn'] },
  { name: 'Hong Leong Bank', category: 'bank', bins: ['970442'], codes: ['HLBVN'], aliases: ['hong leong', 'hlbvn'] },
  { name: 'Indovina Bank', category: 'bank', bins: ['970434'], codes: ['IVB'], aliases: ['indovina', 'ivb'] },
  { name: 'VRB', category: 'bank', bins: ['970421'], codes: ['VRB'], aliases: ['vrb', 'viet nga'] },
  { name: 'KBank', category: 'bank', bins: ['668888'], codes: ['KBANK'], aliases: ['kbank', 'kasikornbank'] },
  { name: 'Citibank', category: 'bank', bins: ['533948'], codes: ['CITIBANK'], aliases: ['citibank'] },
  { name: 'DBS Bank', category: 'bank', bins: ['796500'], codes: ['DBS'], aliases: ['dbs bank'] },
  { name: 'IBK', category: 'bank', bins: ['970455', '970456'], codes: ['IBK'], aliases: ['industrial bank of korea', 'ibk'] },
  { name: 'Kookmin Bank', category: 'bank', bins: ['970462', '970463'], codes: ['KB'], aliases: ['kookmin bank', 'kookmin'] },
  { name: 'KEB Hana Bank', category: 'bank', bins: ['970466', '970467'], codes: ['KEBHANA'], aliases: ['keb hana', 'hana bank'] },
  { name: 'Nonghyup Bank', category: 'bank', bins: ['801011'], codes: ['NHB'], aliases: ['nonghyup'] },
  { name: 'Bank SinoPac', category: 'bank', bins: ['970465'], codes: ['BSP'], aliases: ['sinopac'] },
  { name: 'Cathay United Bank', category: 'bank', bins: ['168999'], codes: ['CUB'], aliases: ['cathay united'] },
  { name: 'E.SUN Bank', category: 'bank', bins: ['963686'], codes: ['ESUN'], aliases: ['e.sun', 'esunbank'] },
  { name: 'ICBC', category: 'bank', bins: ['963669'], codes: ['ICBC'], aliases: ['icbc'] },
  { name: 'Bank of China (HK)', category: 'bank', bins: ['963688'], codes: ['BOCHK'], aliases: ['bochk', 'bank of china'] },
  { name: 'BNP Paribas', category: 'bank', bins: ['963666', '963668'], codes: ['BNP'], aliases: ['bnp paribas'] },
  { name: 'BIDC', category: 'bank', bins: ['555666'], codes: ['BIDC'], aliases: ['bidc'] },
  { name: 'MAFC', category: 'bank', bins: ['977777'], codes: ['MAFC'], aliases: ['mafc', 'mirae asset'] },
]);

const BIN_INDEX = new Map();
const NAME_INDEX = new Map();

export function stripDiacritics(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, (m) => (m === 'đ' ? 'd' : 'D'));
}

function normalizeLookupKey(value) {
  return stripDiacritics(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

for (const entry of BANK_CATALOG) {
  for (const bin of entry.bins) {
    BIN_INDEX.set(bin, entry);
  }
  NAME_INDEX.set(normalizeLookupKey(entry.name), entry);
  for (const code of entry.codes) {
    NAME_INDEX.set(normalizeLookupKey(code), entry);
  }
  for (const alias of entry.aliases) {
    NAME_INDEX.set(normalizeLookupKey(alias), entry);
  }
}

export function lookupBankByBin(bin) {
  if (!bin) return null;
  return BIN_INDEX.get(String(bin).trim()) ?? null;
}

export function normalizeBankName(input) {
  if (!input) return null;
  const key = normalizeLookupKey(input);
  return NAME_INDEX.get(key)?.name ?? null;
}

export function matchBankInText(text) {
  if (!text) return null;
  const hay = ` ${normalizeLookupKey(text)} `;
  if (hay.trim().length < 2) return null;

  // Prefer longer, more specific aliases first (e.g. "pvcombank pay" before "pvcombank", "cake by vpbank" before "vpbank")
  let best = null;
  let bestLen = 0;

  for (const entry of BANK_CATALOG) {
    const candidates = [entry.name, ...entry.aliases];
    for (const raw of candidates) {
      const needle = normalizeLookupKey(raw);
      if (needle.length < 3) continue;
      if (hay.includes(` ${needle} `) && needle.length > bestLen) {
        best = entry;
        bestLen = needle.length;
      }
    }
  }
  return best;
}
