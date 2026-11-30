export interface BankOption {
  code: string;
  shortName: string;
  name: string;
  bin: string;
}

export interface FnbBankConfig {
  bankBin: string;
  bankShortName: string;
  accountNumber: string;
  accountName: string;
}

export const BANK_DIRECTORY: BankOption[] = [
  { code: 'MB', shortName: 'MB Bank', name: 'Ngân hàng TMCP Quân Đội', bin: '970422' },
  { code: 'VCB', shortName: 'Vietcombank', name: 'Ngân hàng TMCP Ngoại Thương VN', bin: '970436' },
  { code: 'TCB', shortName: 'Techcombank', name: 'Ngân hàng TMCP Kỹ Thương VN', bin: '970407' },
  { code: 'BIDV', shortName: 'BIDV', name: 'Ngân hàng TMCP Đầu Tư & Phát Triển VN', bin: '970418' },
  { code: 'ICB', shortName: 'VietinBank', name: 'Ngân hàng TMCP Công Thương VN', bin: '970415' },
  { code: 'ACB', shortName: 'ACB', name: 'Ngân hàng TMCP Á Châu', bin: '970416' },
  { code: 'VPB', shortName: 'VPBank', name: 'Ngân hàng TMCP Việt Nam Thịnh Vượng', bin: '970432' },
  { code: 'STB', shortName: 'Sacombank', name: 'Ngân hàng TMCP Sài Gòn Thương Tín', bin: '970403' },
];

export const BANK_CONFIG_STORAGE_KEY = 'app_fnb_bank_config';

export const DEFAULT_BANK_CONFIG: FnbBankConfig = {
  bankBin: '970422',
  bankShortName: 'MB Bank',
  accountNumber: '888868689999',
  accountName: 'LA VA CA PHE BISTRO',
};

export function normalizeFnbBankConfig(raw?: Partial<FnbBankConfig> | null): FnbBankConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_BANK_CONFIG;
  const bankBin = String(raw.bankBin || '').replace(/\D/g, '').trim() || DEFAULT_BANK_CONFIG.bankBin;
  const matchedBank = BANK_DIRECTORY.find((b) => b.bin === bankBin);
  const bankShortName =
    String(raw.bankShortName || '').trim() ||
    matchedBank?.shortName ||
    DEFAULT_BANK_CONFIG.bankShortName;
  const accountNumber =
    String(raw.accountNumber || '').replace(/\s+/g, '').trim() || DEFAULT_BANK_CONFIG.accountNumber;
  const accountName =
    String(raw.accountName || '').trim().toUpperCase() || DEFAULT_BANK_CONFIG.accountName;
  return {
    bankBin,
    bankShortName,
    accountNumber,
    accountName,
  };
}

export function loadFnbBankConfig(): FnbBankConfig {
  try {
    const raw = localStorage.getItem(BANK_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_BANK_CONFIG;
    return normalizeFnbBankConfig(JSON.parse(raw) as Partial<FnbBankConfig>);
  } catch {
    return DEFAULT_BANK_CONFIG;
  }
}

export function saveFnbBankConfig(config: FnbBankConfig): void {
  try {
    localStorage.setItem(BANK_CONFIG_STORAGE_KEY, JSON.stringify(normalizeFnbBankConfig(config)));
  } catch {
    // ignore storage quota errors
  }
}

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function sanitizeAscii(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9\s\-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Generates an EMVCo / NAPAS VietQR-compliant payload string embedding bank BIN,
 * account number, exact VND transaction amount, and payment memo.
 */
export function buildVietQrPayload(params: {
  bankBin: string;
  accountNumber: string;
  amount: number;
  memo: string;
}): string {
  const cleanBin = params.bankBin.replace(/\D/g, '') || '970422';
  const cleanAccount = params.accountNumber.replace(/\s+/g, '') || '888868689999';
  const roundedAmount = Math.max(0, Math.round(params.amount));
  const cleanMemo = sanitizeAscii(params.memo).slice(0, 50);

  const bankBeneficiary = tlv('00', cleanBin) + tlv('01', cleanAccount);
  const consumerInfo =
    tlv('00', 'A000000727') + tlv('01', bankBeneficiary) + tlv('02', 'QRIBFTTA');

  const parts = [
    tlv('00', '01'),
    tlv('01', roundedAmount > 0 ? '12' : '11'),
    tlv('38', consumerInfo),
    tlv('53', '704'),
  ];

  if (roundedAmount > 0) {
    parts.push(tlv('54', String(roundedAmount)));
  }

  parts.push(tlv('58', 'VN'));

  if (cleanMemo) {
    parts.push(tlv('62', tlv('08', cleanMemo)));
  }

  const bodyWithoutCrc = `${parts.join('')}6304`;
  const crc = crc16Ccitt(bodyWithoutCrc);
  return `${bodyWithoutCrc}${crc}`;
}
