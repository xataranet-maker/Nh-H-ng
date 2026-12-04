export const DEFAULT_STORE_DEPARTMENT = 'Phục Vụ & Thu Ngân';
export const HR_DEPARTMENT = 'HC & NS';
export const STORE_MATRIX_BUCKET = 'QUYNH_TEA';
export const DEFAULT_STAFF_POSITION = 'Nhân viên phục vụ';

export const QUYNH_TEA_DEPARTMENTS = [
  'Phục Vụ & Thu Ngân',
  'Quầy Bar & Pha Chế',
  'Bếp & Làm Bánh',
  'Quản Lý Cửa Hàng',
  'Giao Đơn',
  'An Ninh',
  'HC & NS',
] as const;

export const QUYNH_TEA_POSITIONS_BY_DEPARTMENT: Record<string, readonly string[]> = {
  'Phục Vụ & Thu Ngân': [
    'Nhân viên phục vụ',
    'Thu ngân',
    'Tổ trưởng Phục vụ & Thu ngân',
    'Nhân viên đón tiếp',
  ],
  'Quầy Bar & Pha Chế': [
    'Nhân viên pha chế (Barista)',
    'Barista Trưởng & Pha Chế',
    'Nhân viên phục vụ',
    'Phụ quầy Bar',
  ],
  'Bếp & Làm Bánh': [
    'Nhân viên Bếp & Làm Bánh',
    'Đầu bếp chính',
    'Thợ làm bánh',
    'Phụ bếp',
    'Nhân viên phục vụ',
  ],
  'Quản Lý Cửa Hàng': [
    'Quản lý cửa hàng',
    'Trưởng ca / Giám sát',
    'Nhân viên phục vụ',
  ],
  'Giao Đơn': [
    'Nhân viên giao đơn',
    'Nhân viên phục vụ',
  ],
  'An Ninh': [
    'Nhân viên an ninh / Bảo vệ',
    'Nhân viên phục vụ',
  ],
  'HC & NS': [
    'Chuyên viên Nhân sự (HC-NS)',
    'Kế toán / Hành chính',
    'Nhân viên phục vụ',
  ],
};

const LEGACY_POSITION_REGEX = /^(op|operator|công\s*nhân(\s*vận\s*hành)?|cn\s*vận\s*hành|vận\s*hành)$/i;

const LEGACY_STORE_CODE = String.fromCharCode(77, 85, 76, 84, 73); // Legacy factory dept code
const LEGACY_STORE_FULL = `${LEGACY_STORE_CODE} AUTO`;

export function isHrDepartment(dept?: string | null): boolean {
  const cleaned = String(dept || '').trim().toUpperCase();
  return (
    cleaned === 'HR' ||
    cleaned === 'HC & NS' ||
    cleaned === 'HC-NS' ||
    cleaned === 'HC&NS' ||
    cleaned === 'HÀNH CHÍNH NHÂN SỰ' ||
    cleaned === 'HÀNH CHÍNH & NHÂN SỰ'
  );
}

export function isStoreMatrixBucketKey(dept?: string | null): boolean {
  const cleaned = String(dept || '').trim().toUpperCase();
  return (
    !cleaned ||
    cleaned === STORE_MATRIX_BUCKET ||
    cleaned === LEGACY_STORE_CODE ||
    cleaned === LEGACY_STORE_FULL
  );
}

export function normalizeQuynhTeaDepartment(
  dept?: string | null,
  workUnit?: string | null
): string {
  const rawDept = String(dept || '').trim();
  const upperDept = rawDept.toUpperCase();

  if (isHrDepartment(rawDept)) {
    return HR_DEPARTMENT;
  }

  if (upperDept === 'ADMIN') {
    return 'ADMIN';
  }

  if (
    !rawDept ||
    upperDept === LEGACY_STORE_CODE ||
    upperDept === LEGACY_STORE_FULL ||
    upperDept === STORE_MATRIX_BUCKET
  ) {
    const unitLower = String(workUnit || '').trim().toLowerCase();
    if (unitLower.includes('bar') || unitLower.includes('pha chế') || unitLower.includes('tea')) {
      return 'Quầy Bar & Pha Chế';
    }
    if (unitLower.includes('bếp') || unitLower.includes('bánh')) {
      return 'Bếp & Làm Bánh';
    }
    if (unitLower.includes('phục vụ') || unitLower.includes('thu ngân') || unitLower.includes('bàn')) {
      return 'Phục Vụ & Thu Ngân';
    }
    if (unitLower.includes('quản lý') || unitLower.includes('cửa hàng')) {
      return 'Quản Lý Cửa Hàng';
    }
    if (unitLower.includes('giao') || unitLower.includes('ship')) {
      return 'Giao Đơn';
    }
    if (unitLower.includes('an ninh') || unitLower.includes('bảo vệ')) {
      return 'An Ninh';
    }
    return DEFAULT_STORE_DEPARTMENT;
  }

  if (upperDept === 'SECURITY' || upperDept === 'AN NINH') {
    return 'An Ninh';
  }
  if (upperDept === 'DELIVERY' || upperDept === 'GIAO ĐƠN') {
    return 'Giao Đơn';
  }

  return rawDept;
}

export function getPositionsForDepartment(dept?: string | null): string[] {
  const normalized = normalizeQuynhTeaDepartment(dept);
  const preset = QUYNH_TEA_POSITIONS_BY_DEPARTMENT[normalized];
  if (preset && preset.length > 0) {
    return [...preset];
  }
  return [
    DEFAULT_STAFF_POSITION,
    'Nhân viên pha chế (Barista)',
    'Thu ngân',
    'Nhân viên Bếp & Làm Bánh',
    'Trưởng ca / Giám sát',
    'Nhân viên giao đơn',
    'Nhân viên an ninh / Bảo vệ',
  ];
}

export function getDefaultPositionForDepartment(dept?: string | null): string {
  const positions = getPositionsForDepartment(dept);
  return positions[0] || DEFAULT_STAFF_POSITION;
}

export function normalizeStaffPosition(pos?: string | null): string {
  const trimmed = String(pos || '').trim();
  if (!trimmed || LEGACY_POSITION_REGEX.test(trimmed)) {
    return DEFAULT_STAFF_POSITION;
  }
  return trimmed;
}

export function normalizeStaffRecord<
  T extends { position?: string | null; department?: string | null; workUnit?: string | null }
>(staff: T): T {
  if (!staff || typeof staff !== 'object') return staff;
  const normalizedDept = normalizeQuynhTeaDepartment(staff.department, staff.workUnit);
  const normalizedPos = normalizeStaffPosition(staff.position);
  if (normalizedDept === staff.department && normalizedPos === staff.position) {
    return staff;
  }
  return {
    ...staff,
    department: normalizedDept,
    position: normalizedPos,
  };
}

export function formatQuynhTeaDeptLabel(dept?: string | null, workUnit?: string | null): string {
  const normalized = normalizeQuynhTeaDepartment(dept, workUnit);
  if (normalized === 'ADMIN') return 'QUẢN TRỊ QUỲNH TEA';
  return normalized;
}

export function resolveStaffMatrixBucket(dept?: string | null): 'QUYNH_TEA' | 'ALL' {
  if (isHrDepartment(dept) || String(dept || '').trim().toUpperCase() === 'ALL') {
    return 'ALL';
  }
  return STORE_MATRIX_BUCKET;
}

export function isQuynhTeaStoreDepartment(dept?: string | null): boolean {
  const upper = String(dept || '').trim().toUpperCase();
  if (!upper || upper === LEGACY_STORE_CODE || upper === LEGACY_STORE_FULL || upper === STORE_MATRIX_BUCKET) {
    return true;
  }
  return !isHrDepartment(dept) && upper !== 'ALL';
}
