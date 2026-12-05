import heroCafeBanner from '../assets/images/cafe_hero_banner_1796024137407.jpg';
import signatureCoffeeImg from '../assets/images/drink_signature_coffee_1796024136957.jpg';
import artisanalTeaImg from '../assets/images/drink_artisanal_tea_1796024138434.jpg';
import bistroSteakImg from '../assets/images/food_bistro_steak_1796024137827.jpg';
import trufflePastaImg from '../assets/images/food_truffle_pasta_1796024138508.jpg';
import pastryTiramisuImg from '../assets/images/pastry_croissant_tiramisu_1796024138532.jpg';
import vnCoconutCoffeeImg from '../assets/images/vn_coconut_coffee_1796128196238.jpg';
import vnMatchaLatteImg from '../assets/images/vn_matcha_latte_1796128197075.jpg';
import vnSoursopTeaImg from '../assets/images/vn_soursop_tea_1796128197663.jpg';
import vnBobaMilkTeaImg from '../assets/images/vn_boba_milk_tea_1796128198715.jpg';
import vnMulberryLycheeTeaImg from '../assets/images/vn_mulberry_lychee_tea_1796128197728.jpg';
import vnMangoPassionTeaImg from '../assets/images/vn_mango_passion_tea_1796128199652.jpg';
import {
  MenuItemRecord,
  MenuCategoryRecord,
  FnbTableRecord,
  FnbOrderRecord,
  FnbIngredientRecord,
} from '../types';

export const FNB_HERO_IMAGE = heroCafeBanner;

export const DEFAULT_MENU_CATEGORIES: MenuCategoryRecord[] = [
  { id: 'COFFEE', name: 'Cà Phê', supportsDrinkOptions: true },
  { id: 'TEA', name: 'Trà & Trà Sữa', supportsDrinkOptions: true },
  { id: 'FOOD', name: 'Món Chính', supportsDrinkOptions: false },
  { id: 'PASTRY', name: 'Bánh Ngọt', supportsDrinkOptions: false },
];

export const FNB_PRESET_IMAGES: Array<{ id: string; label: string; url: string }> = [
  { id: 'coffee', label: 'Cà Phê', url: signatureCoffeeImg },
  { id: 'coconut-coffee', label: 'Cà Phê Cốt Dừa / Trứng', url: vnCoconutCoffeeImg },
  { id: 'tea', label: 'Trà Trái Cây', url: artisanalTeaImg },
  { id: 'matcha', label: 'Matcha Latte', url: vnMatchaLatteImg },
  { id: 'soursop-tea', label: 'Trà Mãng Cầu / Chanh', url: vnSoursopTeaImg },
  { id: 'boba-tea', label: 'Trà Sữa Trân Châu', url: vnBobaMilkTeaImg },
  { id: 'berry-tea', label: 'Trà Dâu Tằm / Vải', url: vnMulberryLycheeTeaImg },
  { id: 'mango-tea', label: 'Trà Xoài Chanh Dây', url: vnMangoPassionTeaImg },
  { id: 'steak', label: 'Món Âu / Bò', url: bistroSteakImg },
  { id: 'pasta', label: 'Mì Ý / Món Nóng', url: trufflePastaImg },
  { id: 'pastry', label: 'Bánh Ngọt', url: pastryTiramisuImg },
];

export function normalizeMenuCategories(raw?: unknown): MenuCategoryRecord[] {
  const map = new Map<string, MenuCategoryRecord>();
  for (const def of DEFAULT_MENU_CATEGORIES) {
    map.set(def.id, def);
  }
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Partial<MenuCategoryRecord>;
      const id = String(obj.id || '').trim();
      const name = String(obj.name || '').trim();
      if (!id || !name) continue;
      map.set(id, {
        id,
        name,
        supportsDrinkOptions: Boolean(obj.supportsDrinkOptions),
        createdByAdmin: !DEFAULT_MENU_CATEGORIES.some((d) => d.id === id),
      });
    }
  }
  return Array.from(map.values());
}

export function resolveCategoryLabel(
  categories: MenuCategoryRecord[],
  categoryId: string
): string {
  const found = categories.find((c) => c.id === categoryId);
  if (found) return found.name;
  const fallback = DEFAULT_MENU_CATEGORIES.find((c) => c.id === categoryId);
  return fallback ? fallback.name : categoryId;
}

export function createMenuCategoryId(name: string): string {
  const ascii = String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 18);
  return `CAT_${ascii || 'CUSTOM'}_${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

export function sanitizeMenuImageUrl(rawUrl?: string): string | undefined {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // invalid URL
  }
  return undefined;
}

export async function compressMenuImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WebP...).');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Ảnh quá lớn (tối đa 8MB). Vui lòng chọn ảnh nhẹ hơn.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Không đọc được dữ liệu ảnh.'));
    };
    reader.onerror = () => reject(new Error('Lỗi đọc tệp ảnh.'));
    reader.readAsDataURL(file);
  });

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 560;
      let width = img.naturalWidth || maxDim;
      let height = img.naturalHeight || maxDim;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const compressed = canvas.toDataURL('image/jpeg', 0.8);
      resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export const isMenuItemSoldOut = (item: Pick<MenuItemRecord, 'isAvailable' | 'stockQuantity'>): boolean =>
  !item.isAvailable || (typeof item.stockQuantity === 'number' && item.stockQuantity <= 0);

export const NEW_MENU_ITEM_MAX_AGE_MS = 10 * 24 * 60 * 60 * 1000;

export const parseMenuCreatedAtMs = (
  item: Pick<MenuItemRecord, 'id' | 'createdAt'>
): number | null => {
  if (typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) && item.createdAt > 0) {
    return item.createdAt;
  }
  if (typeof item.createdAt === 'string' && item.createdAt.trim()) {
    const asNumber = Number(item.createdAt.trim());
    if (Number.isFinite(asNumber) && asNumber > 0) return asNumber;
    const parsed = Date.parse(item.createdAt);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const idStr = String(item.id || '');
  const numericMatch = /^menu-(\d{13,})$/i.exec(idStr);
  if (numericMatch) {
    const ts = Number(numericMatch[1]);
    if (Number.isFinite(ts) && ts > 1_700_000_000_000) return ts;
  }
  const base36Match = /^menu-([0-9a-z]{7,10})$/i.exec(idStr);
  if (base36Match) {
    const ts = parseInt(base36Match[1], 36);
    if (Number.isFinite(ts) && ts > 1_700_000_000_000 && ts < 4_102_444_800_000) {
      return ts;
    }
  }
  return null;
};

export const isMenuItemNew = (
  item: Pick<MenuItemRecord, 'id' | 'createdAt'>,
  nowMs: number = Date.now()
): boolean => {
  const createdMs = parseMenuCreatedAtMs(item);
  if (createdMs === null) return false;
  const ageMs = nowMs - createdMs;
  return ageMs >= -60_000 && ageMs < NEW_MENU_ITEM_MAX_AGE_MS;
};

export const TOPPING_OPTIONS = [
  { name: 'Trân châu đường đen', price: 10000 },
  { name: 'Kem cheese muối biển', price: 12000 },
  { name: 'Kem trứng khò béo mịn', price: 14000 },
  { name: 'Hạt đác rim thơm', price: 12000 },
  { name: 'Thạch đào / củ năng giòn', price: 10000 },
  { name: 'Pudding trứng mềm', price: 10000 },
  { name: 'Hạt chia hữu cơ', price: 8000 },
  { name: 'Thêm 1 shot Espresso', price: 15000 },
];

export const INITIAL_MENU_ITEMS: MenuItemRecord[] = [
  {
    id: 'cf-01',
    code: 'CF01',
    name: 'Cà Phê Kem Muối Biển',
    nameEn: 'Salted Cream Iced Coffee',
    category: 'COFFEE',
    price: 52000,
    sizePrices: { S: 45000, M: 52000, L: 59000 },
    description:
      'Espresso Cầu Đất rang mộc kết hợp sữa đặc béo dịu và lớp kem muối biển đánh bông mịn màng.',
    imageUrl: signatureCoffeeImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 30,
    soldQuantity: 12,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Best Seller', 'Cầu Đất Arabica'],
  },
  {
    id: 'cf-02',
    code: 'CF02',
    name: 'Cold Brew Cam Sả Thủ Công',
    nameEn: 'Citrus Lemongrass Cold Brew',
    category: 'COFFEE',
    price: 58000,
    sizePrices: { S: 52000, M: 58000, L: 65000 },
    description:
      'Ủ lạnh 18 giờ từ hạt Ethiopia hương hoa quả, hòa quyện nước ép cam vàng tươi và sả thanh mát.',
    imageUrl: signatureCoffeeImg,
    isSignature: false,
    isAvailable: true,
    stockQuantity: 24,
    soldQuantity: 6,
    prepMinutes: 3,
    supportsDrinkOptions: true,
    tags: ['Ủ lạnh 18h', 'Thanh mát'],
  },
  {
    id: 'cf-03',
    code: 'CF03',
    name: 'Latte Hạt Dẻ Cười Rang',
    nameEn: 'Roasted Pistachio Latte',
    category: 'COFFEE',
    price: 62000,
    sizePrices: { S: 55000, M: 62000, L: 69000 },
    description:
      'Sữa tươi thanh trùng đánh mịn cùng sốt hạt dẻ cười nguyên chất và double shot Espresso thơm lừng.',
    isSignature: false,
    isAvailable: true,
    stockQuantity: 20,
    soldQuantity: 5,
    prepMinutes: 5,
    supportsDrinkOptions: true,
    tags: ['Ít ngọt', 'Nóng / Đá'],
  },
  {
    id: 'cf-04',
    code: 'CF04',
    name: 'Bạc Xỉu Cốt Dừa Nướng',
    nameEn: 'Toasted Coconut Bac Xiu',
    category: 'COFFEE',
    price: 48000,
    sizePrices: { S: 42000, M: 48000, L: 55000 },
    description:
      'Sữa tươi béo ngậy hòa cùng nước cốt dừa Bến Tre, cà phê phin đậm đà và dừa sấy giòn thơm bùi.',
    imageUrl: vnCoconutCoffeeImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 32,
    soldQuantity: 18,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Hot Trend', 'Sài Gòn Style'],
  },
  {
    id: 'cf-05',
    code: 'CF05',
    name: 'Cà Phê Trứng Kem Béo Hà Nội',
    nameEn: 'Hanoi Egg Cream Coffee',
    category: 'COFFEE',
    price: 55000,
    sizePrices: { S: 49000, M: 55000, L: 62000 },
    description:
      'Lớp kem trứng đánh bông mịn như nhung phủ trên cà phê Robusta đặc sản, béo ngậy không tanh.',
    imageUrl: vnCoconutCoffeeImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 26,
    soldQuantity: 15,
    prepMinutes: 5,
    supportsDrinkOptions: true,
    tags: ['Kinh Điển', 'Kem Trứng'],
  },
  {
    id: 'cf-06',
    code: 'CF06',
    name: 'Cà Phê Cốt Dừa Đá Xay',
    nameEn: 'Coconut Coffee Frappe',
    category: 'COFFEE',
    price: 56000,
    sizePrices: { S: 49000, M: 56000, L: 64000 },
    description:
      'Cốt dừa tươi xay nhuyễn mịn mượt như kem tuyết kết hợp shot Espresso đậm thơm và dừa nướng giòn.',
    imageUrl: vnCoconutCoffeeImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 28,
    soldQuantity: 21,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Best Seller', 'Đá Xay'],
  },
  {
    id: 'cf-07',
    code: 'CF07',
    name: 'Bạc Xỉu Kem Cheese Trân Châu',
    nameEn: 'Salted Cheese Bubble Bac Xiu',
    category: 'COFFEE',
    price: 54000,
    sizePrices: { S: 48000, M: 54000, L: 60000 },
    description:
      'Biến tấu Gen Z của bạc xỉu truyền thống với kem cheese mặn béo và trân châu đường đen dẻo dai.',
    imageUrl: vnBobaMilkTeaImg,
    isSignature: false,
    isAvailable: true,
    stockQuantity: 24,
    soldQuantity: 11,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Gen Z Favorite', 'Kèm Trân Châu'],
  },
  {
    id: 'cf-08',
    code: 'CF08',
    name: 'Cà Phê Kem Bơ Sáp Đắk Lắk',
    nameEn: 'Avocado Cream Iced Coffee',
    category: 'COFFEE',
    price: 59000,
    sizePrices: { S: 52000, M: 59000, L: 66000 },
    description:
      'Kem bơ sáp Đắk Lắk xay sánh mịn hòa quyện cùng cà phê phin rang mộc tạo hậu vị béo thơm độc đáo.',
    imageUrl: vnCoconutCoffeeImg,
    isSignature: false,
    isAvailable: true,
    stockQuantity: 20,
    soldQuantity: 9,
    prepMinutes: 5,
    supportsDrinkOptions: true,
    tags: ['Trend Mới', 'Bơ Sáp'],
  },
  {
    id: 'cf-09',
    code: 'CF09',
    name: 'Cold Brew Mãng Cầu Xiêm',
    nameEn: 'Soursop Tropical Cold Brew',
    category: 'COFFEE',
    price: 60000,
    sizePrices: { S: 54000, M: 60000, L: 68000 },
    description:
      'Cà phê ủ lạnh 18 giờ kết hợp mãng cầu xiêm tươi giã tay chua ngọt thanh mát đầy sảng khoái.',
    imageUrl: vnSoursopTeaImg,
    isSignature: false,
    isAvailable: true,
    stockQuantity: 22,
    soldQuantity: 10,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Viral', 'Trái Cây Tươi'],
  },
  {
    id: 'cf-10',
    code: 'CF10',
    name: 'Cà Phê Sữa Tươi Sương Sáo',
    nameEn: 'Fresh Milk Coffee Grass Jelly',
    category: 'COFFEE',
    price: 49000,
    sizePrices: { S: 43000, M: 49000, L: 56000 },
    description:
      'Sữa tươi thanh trùng mát lạnh kết hợp cà phê phin dịu nhẹ và thạch sương sáo đen giòn mát.',
    imageUrl: vnBobaMilkTeaImg,
    isSignature: false,
    isAvailable: true,
    stockQuantity: 26,
    soldQuantity: 8,
    prepMinutes: 3,
    supportsDrinkOptions: true,
    tags: ['Thanh Mát', 'Sương Sáo'],
  },
  {
    id: 'cf-11',
    code: 'CF11',
    name: 'Espresso Sữa Yến Mạch Đường Nâu',
    nameEn: 'Brown Sugar Oat Milk Espresso',
    category: 'COFFEE',
    price: 58000,
    sizePrices: { S: 52000, M: 58000, L: 65000 },
    description:
      'Double shot Espresso kết hợp sữa yến mạch thực vật thơm nhẹ và đường nâu Okinawa ít ngọt.',
    imageUrl: signatureCoffeeImg,
    isSignature: false,
    isAvailable: true,
    stockQuantity: 22,
    soldQuantity: 9,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Oat Milk', 'Healthy'],
  },
  {
    id: 'tea-01',
    code: 'TR01',
    name: 'Trà Ô Long Đào Vàng Tươi',
    nameEn: 'Golden Peach Oolong Tea',
    category: 'TEA',
    price: 55000,
    sizePrices: { S: 49000, M: 55000, L: 62000 },
    description:
      'Trà Ô Long Tứ Quý ủ chuẩn nhiệt độ, kết hợp đào vàng giòn ngâm mật ong hoa rừng và lá bạc hà tươi.',
    imageUrl: artisanalTeaImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 28,
    soldQuantity: 14,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Trà trái cây', 'Signature'],
  },
  {
    id: 'tea-02',
    code: 'TR02',
    name: 'Matcha Uji Kem Cheese',
    nameEn: 'Ceremonial Matcha Macchiato',
    category: 'TEA',
    price: 64000,
    sizePrices: { S: 58000, M: 64000, L: 72000 },
    description:
      'Bột trà xanh Uji nguyên bản Nhật Bản đánh chổi Chasen truyền thống phủ lớp kem phô mai mặn dịu.',
    imageUrl: vnMatchaLatteImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 18,
    soldQuantity: 19,
    prepMinutes: 5,
    supportsDrinkOptions: true,
    tags: ['Uji Matcha', 'Kem Cheese'],
  },
  {
    id: 'tea-03',
    code: 'TR03',
    name: 'Trà Sữa Thiết Quan Âm Trân Châu',
    nameEn: 'Tieguanyin Milk Tea',
    category: 'TEA',
    price: 52000,
    sizePrices: { S: 46000, M: 52000, L: 58000 },
    description:
      'Hương trà Thiết Quan Âm rang nhẹ thanh tao pha cùng sữa tươi béo ngậy và trân châu đường đen ấm.',
    imageUrl: vnBobaMilkTeaImg,
    isSignature: false,
    isAvailable: true,
    stockQuantity: 25,
    soldQuantity: 13,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Trà sữa', 'Kèm trân châu'],
  },
  {
    id: 'tea-04',
    code: 'TR04',
    name: 'Trà Mãng Cầu Xiêm Giã Tay',
    nameEn: 'Hand-Pounded Soursop Tea',
    category: 'TEA',
    price: 56000,
    sizePrices: { S: 49000, M: 56000, L: 64000 },
    description:
      'Cốt trà lục trà lài thanh mát lắc cùng thịt mãng cầu xiêm tươi giã tay chua ngọt tự nhiên.',
    imageUrl: vnSoursopTeaImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 35,
    soldQuantity: 29,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Siêu Hot Trend', 'Mãng Cầu Tươi'],
  },
  {
    id: 'tea-05',
    code: 'TR05',
    name: 'Trà Chanh Giã Tay Quảng Đông',
    nameEn: 'Smashed Perfume Lemon Tea',
    category: 'TEA',
    price: 45000,
    sizePrices: { S: 39000, M: 45000, L: 52000 },
    description:
      'Chanh thơm Quảng Đông giã tay lấy tinh dầu vỏ tươi, lắc mạnh cùng trà nhài xanh và mật ong.',
    imageUrl: vnSoursopTeaImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 34,
    soldQuantity: 24,
    prepMinutes: 3,
    supportsDrinkOptions: true,
    tags: ['Hot Trend', 'Chanh Thơm'],
  },
  {
    id: 'tea-06',
    code: 'TR06',
    name: 'Matcha Latte Yến Mạch Kem Muối',
    nameEn: 'Oat Milk Matcha Salted Cream',
    category: 'TEA',
    price: 66000,
    sizePrices: { S: 59000, M: 66000, L: 74000 },
    description:
      'Trà xanh Uji Nhật kết hợp sữa yến mạch thanh nhẹ và lớp kem muối biển mịn mượt chuẩn gu Gen Z.',
    imageUrl: vnMatchaLatteImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 28,
    soldQuantity: 22,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Viral Gen Z', 'Oat Milk'],
  },
  {
    id: 'tea-07',
    code: 'TR07',
    name: 'Trà Sữa Gạo Rang Kem Phô Mai',
    nameEn: 'Roasted Genmaicha Cheese Milk Tea',
    category: 'TEA',
    price: 55000,
    sizePrices: { S: 48000, M: 55000, L: 62000 },
    description:
      'Hương gạo lứt rang thơm nức quyện hồng trà sữa thanh béo và lớp kem phô mai mặn dịu.',
    imageUrl: vnBobaMilkTeaImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 26,
    soldQuantity: 17,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Genmaicha', 'Kem Cheese'],
  },
  {
    id: 'tea-08',
    code: 'TR08',
    name: 'Trà Ô Long Nhài Sữa Đậm Vị',
    nameEn: 'Rich Jasmine Oolong Milk Tea',
    category: 'TEA',
    price: 54000,
    sizePrices: { S: 48000, M: 54000, L: 60000 },
    description:
      'Cốt trà Ô Long đặc sản Bảo Lộc ướp hoa nhài đậm trà ít ngọt, thơm lừng hậu vị kéo dài.',
    imageUrl: vnBobaMilkTeaImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 30,
    soldQuantity: 20,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Đậm Trà', 'Best Seller'],
  },
  {
    id: 'tea-09',
    code: 'TR09',
    name: 'Trà Dâu Tằm Hạt Đác Đà Lạt',
    nameEn: 'Dalat Mulberry Palm Seed Tea',
    category: 'TEA',
    price: 55000,
    sizePrices: { S: 49000, M: 55000, L: 62000 },
    description:
      'Dâu tằm Đà Lạt ngâm đường phèn thanh dịu kết hợp trà xanh hoa lài và hạt đác rim giòn dẻo.',
    imageUrl: vnMulberryLycheeTeaImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 26,
    soldQuantity: 16,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Đặc Sản Đà Lạt', 'Hạt Đác'],
  },
  {
    id: 'tea-10',
    code: 'TR10',
    name: 'Trà Vải Hoa Hồng Hạt Chia',
    nameEn: 'Rose Lychee Chia Seed Tea',
    category: 'TEA',
    price: 54000,
    sizePrices: { S: 48000, M: 54000, L: 60000 },
    description:
      'Hồng trà thơm hương hoa hồng Đà Lạt cùng vải thiều mọng nước giòn ngọt và hạt chia bổ dưỡng.',
    imageUrl: vnMulberryLycheeTeaImg,
    isSignature: false,
    isAvailable: true,
    stockQuantity: 25,
    soldQuantity: 14,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Thanh Nhiệt', 'Vải Thiều'],
  },
  {
    id: 'tea-11',
    code: 'TR11',
    name: 'Sữa Tươi Trân Châu Đường Đen Kem Trứng Khò',
    nameEn: 'Creme Brulee Brown Sugar Boba Milk',
    category: 'TEA',
    price: 59000,
    sizePrices: { S: 52000, M: 59000, L: 66000 },
    description:
      'Trân châu đường đen nấu ấm kết hợp sữa tươi Dalat Milk và lớp kem trứng khò caramen giòn thơm.',
    imageUrl: vnBobaMilkTeaImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 24,
    soldQuantity: 23,
    prepMinutes: 5,
    supportsDrinkOptions: true,
    tags: ['Crème Brûlée', 'Trân Châu Ấm'],
  },
  {
    id: 'tea-12',
    code: 'TR12',
    name: 'Trà Măng Cụt Tươi Hạt Đác',
    nameEn: 'Fresh Mangosteen Palm Seed Tea',
    category: 'TEA',
    price: 62000,
    sizePrices: { S: 55000, M: 62000, L: 69000 },
    description:
      'Múi măng cụt tươi Lái Thiêu chua ngọt thanh tao kết hợp trà ô long ủ lạnh và hạt đác rim mềm.',
    imageUrl: vnMulberryLycheeTeaImg,
    isSignature: false,
    isAvailable: true,
    stockQuantity: 20,
    soldQuantity: 11,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Mùa Hè Hot', 'Măng Cụt Tươi'],
  },
  {
    id: 'tea-13',
    code: 'TR13',
    name: 'Trà Sữa Nướng Vân Nam Đường Nâu',
    nameEn: 'Roasted Yunnan Brown Sugar Milk Tea',
    category: 'TEA',
    price: 52000,
    sizePrices: { S: 46000, M: 52000, L: 59000 },
    description:
      'Hương caramel nướng quyện cùng trà đen rang đậm vị, sữa tươi và trân châu hoàng kim giòn dai.',
    imageUrl: vnBobaMilkTeaImg,
    isSignature: false,
    isAvailable: true,
    stockQuantity: 28,
    soldQuantity: 15,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Trà Nướng', 'Thơm Béo'],
  },
  {
    id: 'tea-14',
    code: 'TR14',
    name: 'Trà Xoài Chanh Dây Nhiệt Đới',
    nameEn: 'Tropical Mango Passionfruit Tea',
    category: 'TEA',
    price: 54000,
    sizePrices: { S: 48000, M: 54000, L: 60000 },
    description:
      'Xoài cát Hòa Lộc chín mọng cùng chanh dây tươi chua dịu trên nền trà lài xanh thanh mát.',
    imageUrl: vnMangoPassionTeaImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 26,
    soldQuantity: 13,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Chua Ngọt', 'Vitamin C'],
  },
  {
    id: 'tea-15',
    code: 'TR15',
    name: 'Hồng Trà Bơ Sáp Kem Muối',
    nameEn: 'Avocado Black Tea Salted Cream',
    category: 'TEA',
    price: 60000,
    sizePrices: { S: 54000, M: 60000, L: 68000 },
    description:
      'Hồng trà Assam đậm vị kết hợp kem bơ sáp Đắk Lắk béo ngậy và lớp váng sữa muối biển độc lạ.',
    imageUrl: vnMatchaLatteImg,
    isSignature: false,
    isAvailable: true,
    stockQuantity: 20,
    soldQuantity: 10,
    prepMinutes: 5,
    supportsDrinkOptions: true,
    tags: ['Trend Mới', 'Bơ Đắk Lắk'],
  },
  {
    id: 'tea-16',
    code: 'TR16',
    name: 'Trà Dưa Lưới Kem Cheese Mật Ong',
    nameEn: 'Honeydew Melon Cheese Tea',
    category: 'TEA',
    price: 56000,
    sizePrices: { S: 49000, M: 56000, L: 63000 },
    description:
      'Dưa lưới vàng ép tươi thơm mát kết hợp trà ô long nhài thanh dịu và kem phô mai béo mặn.',
    imageUrl: vnMangoPassionTeaImg,
    isSignature: false,
    isAvailable: true,
    stockQuantity: 22,
    soldQuantity: 9,
    prepMinutes: 4,
    supportsDrinkOptions: true,
    tags: ['Ngọt Dịu', 'Kem Cheese'],
  },
  {
    id: 'tea-17',
    code: 'TR17',
    name: 'Trà Xanh Lài Cam Vàng Xí Muội',
    nameEn: 'Jasmine Orange Plum Iced Tea',
    category: 'TEA',
    price: 52000,
    sizePrices: { S: 46000, M: 52000, L: 58000 },
    description:
      'Trà xanh hoa lài ủ lạnh hòa cùng cam vàng tươi cắt lát và vị chua mặn kích thích của xí muội.',
    imageUrl: artisanalTeaImg,
    isSignature: false,
    isAvailable: true,
    stockQuantity: 24,
    soldQuantity: 11,
    prepMinutes: 3,
    supportsDrinkOptions: true,
    tags: ['Giải Nhiệt', 'Cam Tươi'],
  },
  {
    id: 'tea-18',
    code: 'TR18',
    name: 'Trà Sữa Khoai Môn Tươi Nghiền Mochi',
    nameEn: 'Fresh Taro Paste Mochi Milk Tea',
    category: 'TEA',
    price: 58000,
    sizePrices: { S: 52000, M: 58000, L: 65000 },
    description:
      'Khoai môn tím dẻo bùi nghiền mịn thủ công cùng trà sữa tươi thanh nhẹ và mochi sữa kéo sợi.',
    imageUrl: vnBobaMilkTeaImg,
    isSignature: false,
    isAvailable: true,
    stockQuantity: 22,
    soldQuantity: 12,
    prepMinutes: 5,
    supportsDrinkOptions: true,
    tags: ['Khoai Môn', 'Mochi Kéo Sợi'],
  },
  {
    id: 'food-01',
    code: 'MA01',
    name: 'Thăn Ngoại Bò Áp Chảo Bơ Tỏi',
    nameEn: 'Seared Ribeye Herb Butter',
    category: 'FOOD',
    price: 245000,
    description:
      '220g thăn bò Úc nướng vừa chín tới cùng bơ thảo mộc, cà chua bi nướng và khoai tây bi áp chảo.',
    imageUrl: bistroSteakImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 15,
    soldQuantity: 4,
    prepMinutes: 16,
    supportsDrinkOptions: false,
    tags: ['Món chính', 'Bò Úc'],
  },
  {
    id: 'food-02',
    code: 'MA02',
    name: 'Mì Ý Nấm Rừng Sốt Kem Truffle',
    nameEn: 'Black Truffle Wild Mushroom Pasta',
    category: 'FOOD',
    price: 168000,
    description:
      'Sợi Tagliatelle tươi nấu al dente quyện sốt kem nấm truffle đen, nấm đùi gà nướng và phô mai Parmesan.',
    imageUrl: trufflePastaImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 18,
    soldQuantity: 6,
    prepMinutes: 14,
    supportsDrinkOptions: false,
    tags: ['Bistro', 'Vegetarian Friendly'],
  },
  {
    id: 'food-03',
    code: 'MA03',
    name: 'Cơm Gà Sốt Teriyaki Trứng Lòng Đào',
    nameEn: 'Teriyaki Chicken Rice Bowl',
    category: 'FOOD',
    price: 115000,
    description:
      'Đùi gà phi lê nướng da giòn áo sốt Teriyaki thủ công, ăn kèm cơm dẻo Nhật, salad mè rang và trứng lòng đào.',
    isSignature: false,
    isAvailable: true,
    stockQuantity: 22,
    soldQuantity: 8,
    prepMinutes: 12,
    supportsDrinkOptions: false,
    tags: ['Cơm trưa', 'Đậm vị'],
  },
  {
    id: 'pastry-01',
    code: 'BK01',
    name: 'Croissant Bơ Pháp Nướng Giòn',
    nameEn: 'Artisanal French Butter Croissant',
    category: 'PASTRY',
    price: 45000,
    description:
      'Bánh sừng bò 27 lớp cán tay bằng bơ AOP Pháp, vỏ vàng giòn rụm, ruột xốp thơm mùi bơ sữa.',
    imageUrl: pastryTiramisuImg,
    isSignature: false,
    isAvailable: true,
    stockQuantity: 16,
    soldQuantity: 10,
    prepMinutes: 3,
    supportsDrinkOptions: false,
    tags: ['Nướng mỗi sáng', 'Bơ Pháp'],
  },
  {
    id: 'pastry-02',
    code: 'BK02',
    name: 'Tiramisu Espresso Cổ Điển',
    nameEn: 'Classic Espresso Tiramisu',
    category: 'PASTRY',
    price: 68000,
    description:
      'Bánh ladyfinger thấm đẫm Espresso và rượu Rhum nhẹ, xen kẽ kem Mascarpone Ý béo mượt và bột cacao.',
    imageUrl: pastryTiramisuImg,
    isSignature: true,
    isAvailable: true,
    stockQuantity: 14,
    soldQuantity: 8,
    prepMinutes: 3,
    supportsDrinkOptions: false,
    tags: ['Mascarpone Ý', 'Bán chạy'],
  },
  {
    id: 'pastry-03',
    code: 'BK03',
    name: 'Burnt Cheesecake Phô Mai Cháy',
    nameEn: 'Basque Burnt Cheesecake',
    category: 'PASTRY',
    price: 65000,
    description:
      'Lớp mặt caramen thơm nhẹ, phần nhân phô mai tan chảy mềm mượt dùng kèm mứt việt quất chua dịu.',
    isSignature: false,
    isAvailable: true,
    stockQuantity: 12,
    soldQuantity: 5,
    prepMinutes: 3,
    supportsDrinkOptions: false,
    tags: ['Bánh lạnh', 'Ít đường'],
  },
];

const TRENDING_VN_DRINK_IDS = new Set([
  'cf-04',
  'cf-05',
  'cf-06',
  'cf-07',
  'cf-08',
  'cf-09',
  'cf-10',
  'cf-11',
  'tea-04',
  'tea-05',
  'tea-06',
  'tea-07',
  'tea-08',
  'tea-09',
  'tea-10',
  'tea-11',
  'tea-12',
  'tea-13',
  'tea-14',
  'tea-15',
  'tea-16',
  'tea-17',
  'tea-18',
]);

export function mergeTrendingMenuItems(rawItems?: MenuItemRecord[] | null): MenuItemRecord[] {
  const existing = Array.isArray(rawItems) ? rawItems : [];
  if (existing.length === 0) return INITIAL_MENU_ITEMS;

  const defaultById = new Map(INITIAL_MENU_ITEMS.map((item) => [item.id, item]));
  const updatedExisting = existing.map((item) => {
    const def = defaultById.get(item.id);
    if (!def) return item;
    const needsImage =
      !item.imageUrl ||
      !String(item.imageUrl).trim() ||
      (item.id === 'tea-02' && item.imageUrl === artisanalTeaImg);
    if (needsImage && def.imageUrl) {
      return { ...item, imageUrl: def.imageUrl };
    }
    return item;
  });

  // If persisted menu comes from before trending drinks were added, merge them all in non-destructively
  const alreadyHasTrendingDrinks = updatedExisting.some((item) =>
    TRENDING_VN_DRINK_IDS.has(item.id)
  );
  if (alreadyHasTrendingDrinks) {
    return updatedExisting;
  }

  const existingIds = new Set(updatedExisting.map((item) => item.id));
  const missingTrending = INITIAL_MENU_ITEMS.filter(
    (item) => TRENDING_VN_DRINK_IDS.has(item.id) && !existingIds.has(item.id)
  );
  return [...updatedExisting, ...missingTrending];
}

export const INITIAL_FNB_TABLES: FnbTableRecord[] = [
  { id: 'DELIVERY', name: 'Giao Hàng Tận Nơi', zone: 'MANG VỀ', seats: 0, status: 'AVAILABLE' },
  { id: 'TAKEAWAY', name: 'Mang Về / Tự Đến Lấy', zone: 'MANG VỀ', seats: 0, status: 'AVAILABLE' },
  { id: 'B01', name: 'Bàn 01', zone: 'SÂN VƯỜN', seats: 2, status: 'OCCUPIED', guestCount: 2 },
  { id: 'B02', name: 'Bàn 02', zone: 'SÂN VƯỜN', seats: 4, status: 'AVAILABLE' },
  { id: 'B03', name: 'Bàn 03', zone: 'SÂN VƯỜN', seats: 4, status: 'RESERVED', guestCount: 4 },
  { id: 'B04', name: 'Bàn 04', zone: 'SÂN VƯỜN', seats: 6, status: 'AVAILABLE' },
  { id: 'B05', name: 'Bàn 05', zone: 'MÁY LẠNH', seats: 2, status: 'OCCUPIED', guestCount: 2 },
  { id: 'B06', name: 'Bàn 06', zone: 'MÁY LẠNH', seats: 4, status: 'AVAILABLE' },
  { id: 'B07', name: 'Bàn 07', zone: 'MÁY LẠNH', seats: 4, status: 'AVAILABLE' },
  { id: 'B08', name: 'Bàn 08', zone: 'MÁY LẠNH', seats: 6, status: 'AVAILABLE' },
  { id: 'B09', name: 'Bàn 09', zone: 'MÁY LẠNH', seats: 8, status: 'AVAILABLE' },
  { id: 'B10', name: 'Bar 10', zone: 'QUẦY BAR', seats: 2, status: 'AVAILABLE' },
  { id: 'B11', name: 'Bar 11', zone: 'QUẦY BAR', seats: 2, status: 'AVAILABLE' },
];

export const INITIAL_FNB_ORDERS: FnbOrderRecord[] = [
  {
    id: 'ord-seed-delivery-1',
    orderNumber: 'ORD-103',
    tableId: 'DELIVERY',
    tableName: 'Giao Hàng Tận Nơi',
    customerName: 'Nguyễn Minh Tâm',
    customerPhone: '0912345678',
    customerUsername: '0912345678',
    customerAddress: '54 Liễu Giai, Ba Đình, Hà Nội',
    customerLat: 21.0321,
    customerLng: 105.8124,
    orderType: 'DELIVERY',
    items: [
      {
        id: 'oi-del-1',
        menuItemId: 'cf-01',
        name: 'Cà Phê Kem Muối Biển',
        category: 'COFFEE',
        unitPrice: 52000,
        quantity: 2,
        size: 'M',
        sugar: '70%',
        ice: 'Đá riêng',
      },
      {
        id: 'oi-del-2',
        menuItemId: 'tea-02',
        name: 'Matcha Uji Kem Cheese',
        category: 'TEA',
        unitPrice: 64000,
        quantity: 1,
        size: 'M',
        sugar: '50%',
        ice: 'Ít đá',
      },
    ],
    subtotal: 168000,
    discount: 0,
    total: 168000,
    status: 'PREPARING',
    deliveryStatus: 'PREPARING',
    createdAt: new Date(Date.now() - 7 * 60000).toLocaleString('vi-VN'),
    note: 'Giao cổng sảnh văn phòng, gọi trước 5 phút',
  },
  {
    id: 'ord-seed-1',
    orderNumber: 'ORD-101',
    tableId: 'B01',
    tableName: 'Bàn 01',
    customerName: 'Chị Lan Anh',
    orderType: 'DINE_IN',
    items: [
      {
        id: 'oi-1',
        menuItemId: 'cf-01',
        name: 'Cà Phê Kem Muối Biển',
        category: 'COFFEE',
        unitPrice: 52000,
        quantity: 1,
        size: 'M',
        sugar: '70%',
        ice: 'Ít đá',
      },
      {
        id: 'oi-2',
        menuItemId: 'pastry-01',
        name: 'Croissant Bơ Pháp Nướng Giòn',
        category: 'PASTRY',
        unitPrice: 45000,
        quantity: 1,
      },
    ],
    subtotal: 97000,
    discount: 0,
    total: 97000,
    status: 'PREPARING',
    createdAt: new Date(Date.now() - 12 * 60000).toLocaleString('vi-VN'),
    note: 'Làm nóng bánh Croissant trước khi mang ra',
  },
  {
    id: 'ord-seed-2',
    orderNumber: 'ORD-102',
    tableId: 'B05',
    tableName: 'Bàn 05',
    customerName: 'Anh Minh Đức',
    orderType: 'DINE_IN',
    items: [
      {
        id: 'oi-3',
        menuItemId: 'food-01',
        name: 'Thăn Ngoại Bò Áp Chảo Bơ Tỏi',
        category: 'FOOD',
        unitPrice: 245000,
        quantity: 1,
        note: 'Chín vừa (Medium)',
      },
      {
        id: 'oi-4',
        menuItemId: 'tea-01',
        name: 'Trà Ô Long Đào Vàng Tươi',
        category: 'TEA',
        unitPrice: 65000,
        quantity: 1,
        size: 'M',
        sugar: '50%',
        ice: 'Đá vừa',
        toppings: [{ name: 'Thạch đào giòn', price: 10000 }],
      },
    ],
    subtotal: 310000,
    discount: 0,
    total: 310000,
    status: 'PENDING',
    createdAt: new Date(Date.now() - 4 * 60000).toLocaleString('vi-VN'),
  },
];

export const INITIAL_FNB_INGREDIENTS: FnbIngredientRecord[] = [
  {
    id: 'ing-1',
    code: 'NL-CF01',
    name: 'Cà phê hạt Arabica Cầu Đất (Rang mộc)',
    category: 'COFFEE_TEA',
    unit: 'kg',
    quantity: 18.5,
    minStock: 5,
    supplier: 'Nông Trại Cầu Đất',
    updatedAt: new Date().toLocaleDateString('vi-VN'),
  },
  {
    id: 'ing-2',
    code: 'NL-TR01',
    name: 'Trà Ô Long Tứ Quý thượng hạng',
    category: 'COFFEE_TEA',
    unit: 'kg',
    quantity: 6.2,
    minStock: 3,
    supplier: 'Bảo Lộc Tea Co.',
    updatedAt: new Date().toLocaleDateString('vi-VN'),
  },
  {
    id: 'ing-3',
    code: 'NL-SU01',
    name: 'Sữa tươi thanh trùng không đường',
    category: 'DAIRY',
    unit: 'lít',
    quantity: 24,
    minStock: 10,
    supplier: 'Dalat Milk',
    updatedAt: new Date().toLocaleDateString('vi-VN'),
  },
  {
    id: 'ing-4',
    code: 'NL-SU02',
    name: 'Kem béo Rich’s & Cream Cheese Anchor',
    category: 'DAIRY',
    unit: 'hộp',
    quantity: 4,
    minStock: 6,
    supplier: 'Thực Phẩm Á Âu',
    updatedAt: new Date().toLocaleDateString('vi-VN'),
  },
  {
    id: 'ing-5',
    code: 'NL-BP01',
    name: 'Thăn ngoại bò Úc tươi (Ribeye)',
    category: 'KITCHEN',
    unit: 'kg',
    quantity: 8.5,
    minStock: 4,
    supplier: 'Meat & More',
    updatedAt: new Date().toLocaleDateString('vi-VN'),
  },
  {
    id: 'ing-6',
    code: 'NL-VC01',
    name: 'Ly giấy 2 lớp 500ml & nắp tim cao cấp',
    category: 'PACKAGING',
    unit: 'lốc (50 cái)',
    quantity: 14,
    minStock: 5,
    supplier: 'EcoPack VN',
    updatedAt: new Date().toLocaleDateString('vi-VN'),
  },
];
