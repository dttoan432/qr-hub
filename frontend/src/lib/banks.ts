import { normalizeSearchPhrase, normalizeVietnamese } from './utils';

export type BankCategory = 'ewallet' | 'bank';

export interface BankCatalogEntry {
  name: string;
  category: BankCategory;
  shortCode?: string;
  aliases: string[];
}

export const EWALLET_ENTRIES: BankCatalogEntry[] = [
  { name: 'MoMo', category: 'ewallet', shortCode: 'MOMO', aliases: ['momo', 'vi momo', 'mm'] },
  { name: 'VNPay', category: 'ewallet', shortCode: 'VNPAY', aliases: ['vnpay', 'vnpay-qr', 'vi vnpay'] },
  { name: 'ZaloPay', category: 'ewallet', shortCode: 'ZALOPAY', aliases: ['zalopay', 'zalo pay', 'vi zalopay'] },
  {
    name: 'Viettel Money',
    category: 'ewallet',
    shortCode: 'VTLMONEY',
    aliases: ['viettel money', 'viettelmoney', 'viettelpay', 'viettel pay'],
  },
  {
    name: 'ShopeePay',
    category: 'ewallet',
    shortCode: 'SHOPEEPAY',
    aliases: ['shopeepay', 'shopee pay', 'airpay'],
  },
  {
    name: 'VNPT Money',
    category: 'ewallet',
    shortCode: 'VNPTMONEY',
    aliases: ['vnpt money', 'vnptmoney', 'vnpt pay'],
  },
  {
    name: 'MobiFone Money',
    category: 'ewallet',
    shortCode: 'MVAS',
    aliases: ['mobifone money', 'mobifone pay', 'mvas'],
  },
];

export const BANK_ENTRIES: BankCatalogEntry[] = [
  { name: 'Vietcombank', category: 'bank', shortCode: 'VCB', aliases: ['vietcombank', 'vcb', 'ngoai thuong'] },
  { name: 'Techcombank', category: 'bank', shortCode: 'TCB', aliases: ['techcombank', 'tcb', 'ky thuong'] },
  {
    name: 'VietinBank',
    category: 'bank',
    shortCode: 'CTG',
    aliases: ['vietinbank', 'vietin', 'ctg', 'icb', 'cong thuong', 'ipay'],
  },
  { name: 'BIDV', category: 'bank', shortCode: 'BIDV', aliases: ['bidv', 'dau tu va phat trien'] },
  { name: 'Agribank', category: 'bank', shortCode: 'VBA', aliases: ['agribank', 'vba', 'nong nghiep'] },
  { name: 'ACB', category: 'bank', shortCode: 'ACB', aliases: ['acb', 'a chau'] },
  { name: 'MB Bank', category: 'bank', shortCode: 'MBB', aliases: ['mb bank', 'mbbank', 'mb', 'mbb', 'quan doi'] },
  { name: 'VPBank', category: 'bank', shortCode: 'VPB', aliases: ['vpbank', 'vp bank', 'vpb', 'thinh vuong'] },
  { name: 'TPBank', category: 'bank', shortCode: 'TPB', aliases: ['tpbank', 'tp bank', 'tpb', 'tien phong'] },
  { name: 'Sacombank', category: 'bank', shortCode: 'STB', aliases: ['sacombank', 'stb', 'sai gon thuong tin'] },
  { name: 'VIB', category: 'bank', shortCode: 'VIB', aliases: ['vib', 'quoc te'] },
  { name: 'HDBank', category: 'bank', shortCode: 'HDB', aliases: ['hdbank', 'hd bank', 'hdb'] },
  { name: 'SHB', category: 'bank', shortCode: 'SHB', aliases: ['shb', 'sai gon ha noi'] },
  { name: 'MSB', category: 'bank', shortCode: 'MSB', aliases: ['msb', 'hang hai', 'maritime'] },
  { name: 'OCB', category: 'bank', shortCode: 'OCB', aliases: ['ocb', 'phuong dong'] },
  { name: 'Eximbank', category: 'bank', shortCode: 'EIB', aliases: ['eximbank', 'eib', 'xuat nhap khau'] },
  { name: 'SeABank', category: 'bank', shortCode: 'SEAB', aliases: ['seabank', 'sea bank', 'dong nam a'] },
  {
    name: 'LPBank',
    category: 'bank',
    shortCode: 'LPB',
    aliases: ['lpbank', 'lpb', 'loc phat', 'lienvietpostbank', 'lien viet'],
  },
  { name: 'Nam A Bank', category: 'bank', shortCode: 'NAB', aliases: ['nam a bank', 'namabank', 'nab'] },
  { name: 'Cake by VPBank', category: 'bank', shortCode: 'CAKE', aliases: ['cake', 'cake by vpbank'] },
  { name: 'Ubank by VPBank', category: 'bank', shortCode: 'UBANK', aliases: ['ubank', 'ubank by vpbank'] },
  { name: 'Timo', category: 'bank', shortCode: 'TIMO', aliases: ['timo', 'timo digital'] },
  { name: 'TNEX', category: 'bank', shortCode: 'TNEX', aliases: ['tnex', 'tnex by msb'] },
  { name: 'Bac A Bank', category: 'bank', shortCode: 'BAB', aliases: ['bac a bank', 'bacabank', 'bab'] },
  { name: 'ABBank', category: 'bank', shortCode: 'ABB', aliases: ['abbank', 'ab bank', 'abb', 'an binh'] },
  { name: 'VietBank', category: 'bank', shortCode: 'VIETBANK', aliases: ['vietbank', 'viet bank'] },
  { name: 'VietABank', category: 'bank', shortCode: 'VAB', aliases: ['vietabank', 'viet a bank', 'vab'] },
  { name: 'KienlongBank', category: 'bank', shortCode: 'KLB', aliases: ['kienlongbank', 'kien long', 'klb'] },
  { name: 'BaoViet Bank', category: 'bank', shortCode: 'BVB', aliases: ['baoviet bank', 'baovietbank', 'bao viet', 'bvb'] },
  { name: 'Saigonbank', category: 'bank', shortCode: 'SGICB', aliases: ['saigonbank', 'saigon bank', 'sgicb'] },
  { name: 'PGBank', category: 'bank', shortCode: 'PGB', aliases: ['pgbank', 'pg bank', 'pgb'] },
  { name: 'NCB', category: 'bank', shortCode: 'NCB', aliases: ['ncb', 'quoc dan'] },
  { name: 'BVBank', category: 'bank', shortCode: 'VCCB', aliases: ['bvbank', 'vietcapitalbank', 'ban viet', 'vccb'] },
  { name: 'PVcomBank', category: 'bank', shortCode: 'PVCB', aliases: ['pvcombank', 'pvcb', 'dai chung'] },
  { name: 'PVcomBank Pay', category: 'bank', shortCode: 'PVDB', aliases: ['pvcombank pay', 'pvdb'] },
  { name: 'Vikki Bank', category: 'bank', shortCode: 'VIKKI', aliases: ['vikki', 'vikki bank', 'donga bank', 'dong a'] },
  { name: 'MBV', category: 'bank', shortCode: 'MBV', aliases: ['mbv', 'oceanbank', 'dai duong'] },
  { name: 'VCBNeo', category: 'bank', shortCode: 'CBB', aliases: ['vcbneo', 'cbbank', 'cb bank'] },
  { name: 'GPBank', category: 'bank', shortCode: 'GPB', aliases: ['gpbank', 'gp bank', 'dau khi toan cau'] },
  { name: 'SCB', category: 'bank', shortCode: 'SCB', aliases: ['scb', 'sai gon'] },
  { name: 'Co-opBank', category: 'bank', shortCode: 'COOPBANK', aliases: ['coopbank', 'co-opbank', 'hop tac xa'] },
  { name: 'VBSP', category: 'bank', shortCode: 'VBSP', aliases: ['vbsp', 'chinh sach xa hoi'] },
  { name: 'UOB', category: 'bank', shortCode: 'UOB', aliases: ['uob', 'united overseas'] },
  { name: 'Shinhan Bank', category: 'bank', shortCode: 'SHBVN', aliases: ['shinhan', 'shinhan bank', 'shbvn'] },
  { name: 'Woori Bank', category: 'bank', shortCode: 'WVN', aliases: ['woori', 'woori bank', 'wvn'] },
  { name: 'HSBC', category: 'bank', shortCode: 'HSBC', aliases: ['hsbc'] },
  { name: 'Standard Chartered', category: 'bank', shortCode: 'SCVN', aliases: ['standard chartered', 'scvn'] },
  { name: 'CIMB', category: 'bank', shortCode: 'CIMB', aliases: ['cimb'] },
  { name: 'Public Bank', category: 'bank', shortCode: 'PBVN', aliases: ['public bank', 'pbvn'] },
  { name: 'Hong Leong Bank', category: 'bank', shortCode: 'HLBVN', aliases: ['hong leong', 'hlbvn'] },
  { name: 'Indovina Bank', category: 'bank', shortCode: 'IVB', aliases: ['indovina', 'ivb'] },
  { name: 'VRB', category: 'bank', shortCode: 'VRB', aliases: ['vrb', 'viet nga'] },
  { name: 'KBank', category: 'bank', shortCode: 'KBANK', aliases: ['kbank', 'kasikornbank'] },
  { name: 'Citibank', category: 'bank', shortCode: 'CITIBANK', aliases: ['citibank', 'citi'] },
  { name: 'DBS Bank', category: 'bank', shortCode: 'DBS', aliases: ['dbs', 'dbs bank'] },
  { name: 'IBK', category: 'bank', shortCode: 'IBK', aliases: ['ibk', 'industrial bank of korea'] },
  { name: 'Kookmin Bank', category: 'bank', shortCode: 'KB', aliases: ['kookmin', 'kb bank'] },
  { name: 'KEB Hana Bank', category: 'bank', shortCode: 'KEBHANA', aliases: ['keb hana', 'hana bank'] },
  { name: 'Nonghyup Bank', category: 'bank', shortCode: 'NHB', aliases: ['nonghyup', 'nhb'] },
  { name: 'Bank SinoPac', category: 'bank', shortCode: 'BSP', aliases: ['sinopac', 'bsp'] },
  { name: 'Cathay United Bank', category: 'bank', shortCode: 'CUB', aliases: ['cathay united', 'cub'] },
  { name: 'E.SUN Bank', category: 'bank', shortCode: 'ESUN', aliases: ['esun', 'e.sun'] },
  { name: 'ICBC', category: 'bank', shortCode: 'ICBC', aliases: ['icbc'] },
  { name: 'Bank of China (HK)', category: 'bank', shortCode: 'BOCHK', aliases: ['bochk', 'bank of china'] },
  { name: 'BNP Paribas', category: 'bank', shortCode: 'BNP', aliases: ['bnp paribas', 'bnp'] },
  { name: 'BIDC', category: 'bank', shortCode: 'BIDC', aliases: ['bidc'] },
  { name: 'MAFC', category: 'bank', shortCode: 'MAFC', aliases: ['mafc', 'mirae asset'] },
];

export const BANK_CATALOG: BankCatalogEntry[] = [...EWALLET_ENTRIES, ...BANK_ENTRIES];

export function findCanonicalBank(input: string): BankCatalogEntry | undefined {
  const compact = normalizeVietnamese(input);
  if (!compact) return undefined;
  return BANK_CATALOG.find((entry) => {
    if (normalizeVietnamese(entry.name) === compact) return true;
    if (entry.shortCode && normalizeVietnamese(entry.shortCode) === compact) return true;
    return entry.aliases.some((alias) => normalizeVietnamese(alias) === compact);
  });
}

export function matchesBankQuery(entry: BankCatalogEntry, query: string): boolean {
  const qCompact = normalizeVietnamese(query);
  if (!qCompact) return true;
  const qPhrase = normalizeSearchPhrase(query);
  if (normalizeVietnamese(entry.name).includes(qCompact)) return true;
  if (entry.shortCode && normalizeVietnamese(entry.shortCode).includes(qCompact)) return true;
  return entry.aliases.some(
    (alias) => normalizeVietnamese(alias).includes(qCompact) || normalizeSearchPhrase(alias).includes(qPhrase),
  );
}

export function bankNamesEqual(a: string, b: string): boolean {
  return normalizeVietnamese(a) === normalizeVietnamese(b);
}
