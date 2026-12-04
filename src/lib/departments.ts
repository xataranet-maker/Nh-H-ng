export const DEFAULT_STORE_DEPARTMENT = 'Quầy Bar & Pha Chế';
export const HR_DEPARTMENT = 'HC & NS';
export const STORE_MATRIX_BUCKET = 'QUYNH_TEA';
export const DEFAULT_STAFF_POSITION = 'Nhân viên Quầy Bar / Phục vụ';

export const QUYNH_TEA_DEPARTMENTS = [
  'Quầy Bar & Pha Chế',
  'Bếp & Làm Bánh',
  'Phục Vụ & Thu Ngân',
  'Quản Lý Cửa Hàng',
  'Giao Đơn',
  'An Ninh',
  'HC & NS',
] as const;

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
