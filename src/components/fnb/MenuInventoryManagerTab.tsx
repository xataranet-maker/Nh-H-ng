import React, { useMemo, useState } from 'react';
import {
  UtensilsCrossed,
  Package,
  Plus,
  Search,
  Edit3,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  X,
  Minus,
  FolderPlus,
  Image as ImageIcon,
} from 'lucide-react';
import {
  FnbIngredientCategory,
  FnbIngredientRecord,
  MenuCategory,
  MenuCategoryRecord,
  MenuItemRecord,
} from '../../types';
import {
  createMenuCategoryId,
  DEFAULT_MENU_CATEGORIES,
  isMenuItemSoldOut,
  resolveCategoryLabel,
  sanitizeMenuImageUrl,
} from '../../data/fnbData';
import { AdminManageCategoriesModal, MenuImagePicker } from './AdminFnbModals';

interface MenuInventoryManagerTabProps {
  menuItems: MenuItemRecord[];
  onUpdateMenuItems: (items: MenuItemRecord[]) => void;
  menuCategories?: MenuCategoryRecord[];
  onAddMenuCategory?: (category: MenuCategoryRecord) => void;
  onDeleteMenuCategory?: (categoryId: string) => void;
  isAdmin?: boolean;
  ingredients: FnbIngredientRecord[];
  onUpdateIngredients: (items: FnbIngredientRecord[]) => void;
}

const ING_CATEGORY_LABELS: Record<FnbIngredientCategory, string> = {
  COFFEE_TEA: 'Cà Phê & Trà',
  DAIRY: 'Sữa & Kem',
  KITCHEN: 'Nguyên Liệu Bếp',
  PACKAGING: 'Ly & Bao Bì',
  OTHER: 'Khác',
};

const formatVnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`;

export const MenuInventoryManagerTab: React.FC<MenuInventoryManagerTabProps> = ({
  menuItems,
  onUpdateMenuItems,
  menuCategories,
  onAddMenuCategory,
  onDeleteMenuCategory,
  isAdmin = true,
  ingredients,
  onUpdateIngredients,
}) => {
  const categories =
    menuCategories && menuCategories.length > 0 ? menuCategories : DEFAULT_MENU_CATEGORIES;

  const [subTab, setSubTab] = useState<'MENU' | 'INVENTORY'>('MENU');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | MenuCategory>('ALL');

  // Menu form modal
  const [editingMenu, setEditingMenu] = useState<MenuItemRecord | null>(null);
  const [isNewMenu, setIsNewMenu] = useState(false);
  const [showManageCategoriesModal, setShowManageCategoriesModal] = useState(false);
  const [showInlineCatForm, setShowInlineCatForm] = useState(false);
  const [inlineCatName, setInlineCatName] = useState('');
  const [inlineCatIsDrink, setInlineCatIsDrink] = useState(true);

  // Ingredient form modal
  const [editingIng, setEditingIng] = useState<FnbIngredientRecord | null>(null);
  const [isNewIng, setIsNewIng] = useState(false);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [menuItems, searchQuery, categoryFilter]);

  const filteredIngredients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ingredients;
    return ingredients.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.code.toLowerCase().includes(q) ||
        (i.supplier || '').toLowerCase().includes(q)
    );
  }, [ingredients, searchQuery]);

  const lowStockCount = useMemo(
    () => ingredients.filter((i) => i.quantity <= i.minStock).length,
    [ingredients]
  );

  const menuStats = useMemo(() => {
    const soldOutCount = menuItems.filter((m) => isMenuItemSoldOut(m)).length;
    const lowCount = menuItems.filter(
      (m) => !isMenuItemSoldOut(m) && typeof m.stockQuantity === 'number' && m.stockQuantity <= 5
    ).length;
    const activeCount = menuItems.length - soldOutCount;
    const totalSold = menuItems.reduce((sum, m) => sum + (m.soldQuantity ?? 0), 0);
    return { soldOutCount, lowCount, activeCount, totalSold };
  }, [menuItems]);

  const toggleMenuAvailability = (id: string) => {
    onUpdateMenuItems(
      menuItems.map((m) => {
        if (m.id !== id) return m;
        const currentlySoldOut = isMenuItemSoldOut(m);
        if (currentlySoldOut) {
          const nextStock =
            typeof m.stockQuantity === 'number' && m.stockQuantity <= 0 ? 10 : m.stockQuantity;
          return { ...m, isAvailable: true, stockQuantity: nextStock };
        }
        return { ...m, isAvailable: false };
      })
    );
  };

  const updateMenuStockQuantity = (id: string, nextQty: number) => {
    const cleanQty = Math.max(0, Math.round(Number.isFinite(nextQty) ? nextQty : 0));
    onUpdateMenuItems(
      menuItems.map((m) =>
        m.id === id
          ? {
              ...m,
              stockQuantity: cleanQty,
              isAvailable: cleanQty > 0,
            }
          : m
      )
    );
  };

  const updateMenuPrice = (id: string, nextPrice: number) => {
    const cleanPrice = Math.max(0, Math.round(Number.isFinite(nextPrice) ? nextPrice : 0));
    onUpdateMenuItems(
      menuItems.map((m) =>
        m.id === id
          ? {
              ...m,
              price: cleanPrice,
              sizePrices: m.supportsDrinkOptions
                ? {
                    S: Math.max(10000, cleanPrice - 6000),
                    M: cleanPrice,
                    L: cleanPrice + 10000,
                  }
                : undefined,
            }
          : m
      )
    );
  };

  const adjustMenuStock = (id: string, delta: number) => {
    onUpdateMenuItems(
      menuItems.map((m) => {
        if (m.id !== id) return m;
        const base = typeof m.stockQuantity === 'number' ? m.stockQuantity : 20;
        const cleanQty = Math.max(0, base + delta);
        return {
          ...m,
          stockQuantity: cleanQty,
          isAvailable: cleanQty > 0,
        };
      })
    );
  };

  const openAddMenu = () => {
    const firstCat = categories[0];
    setIsNewMenu(true);
    setShowInlineCatForm(false);
    setInlineCatName('');
    setEditingMenu({
      id: `menu-${Date.now()}`,
      code: `MN${String(menuItems.length + 1).padStart(2, '0')}`,
      name: '',
      category: firstCat?.id || 'COFFEE',
      price: 49000,
      description: '',
      imageUrl: undefined,
      isSignature: false,
      isAvailable: true,
      stockQuantity: 25,
      soldQuantity: 0,
      prepMinutes: 5,
      supportsDrinkOptions: Boolean(firstCat?.supportsDrinkOptions ?? true),
      createdAt: Date.now(),
    });
  };

  const handleCreateInlineCategory = () => {
    const clean = inlineCatName.trim();
    if (!clean || !onAddMenuCategory || !editingMenu) return;
    const existing = categories.find(
      (c) => c.name.trim().toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      setEditingMenu({
        ...editingMenu,
        category: existing.id,
        supportsDrinkOptions: Boolean(existing.supportsDrinkOptions),
      });
      setShowInlineCatForm(false);
      setInlineCatName('');
      return;
    }
    const created: MenuCategoryRecord = {
      id: createMenuCategoryId(clean),
      name: clean,
      supportsDrinkOptions: inlineCatIsDrink,
      createdByAdmin: true,
    };
    onAddMenuCategory(created);
    setEditingMenu({
      ...editingMenu,
      category: created.id,
      supportsDrinkOptions: inlineCatIsDrink,
    });
    setShowInlineCatForm(false);
    setInlineCatName('');
  };

  const handleSaveMenu = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMenu || !editingMenu.name.trim()) return;
    const cleanPrice = Math.max(0, Math.round(editingMenu.price));
    const cleanStock =
      typeof editingMenu.stockQuantity === 'number'
        ? Math.max(0, Math.round(editingMenu.stockQuantity))
        : 0;
    const normalized: MenuItemRecord = {
      ...editingMenu,
      price: cleanPrice,
      imageUrl: sanitizeMenuImageUrl(editingMenu.imageUrl),
      sizePrices:
        editingMenu.supportsDrinkOptions
          ? editingMenu.sizePrices || {
              S: Math.max(10000, cleanPrice - 6000),
              M: cleanPrice,
              L: cleanPrice + 10000,
            }
          : undefined,
      stockQuantity: cleanStock,
      soldQuantity: Math.max(0, Math.round(editingMenu.soldQuantity ?? 0)),
      isAvailable: cleanStock > 0 ? editingMenu.isAvailable : false,
      createdAt: isNewMenu ? editingMenu.createdAt ?? Date.now() : editingMenu.createdAt,
    };
    if (isNewMenu) {
      onUpdateMenuItems([normalized, ...menuItems]);
    } else {
      onUpdateMenuItems(menuItems.map((m) => (m.id === normalized.id ? normalized : m)));
    }
    setEditingMenu(null);
  };

  const handleDeleteMenu = (id: string) => {
    onUpdateMenuItems(menuItems.filter((m) => m.id !== id));
  };

  const adjustStock = (id: string, delta: number) => {
    onUpdateIngredients(
      ingredients.map((i) =>
        i.id === id
          ? {
              ...i,
              quantity: Math.max(0, Math.round((i.quantity + delta) * 10) / 10),
              updatedAt: new Date().toLocaleDateString('vi-VN'),
            }
          : i
      )
    );
  };

  const openAddIngredient = () => {
    setIsNewIng(true);
    setEditingIng({
      id: `ing-${Date.now()}`,
      code: `NL-${String(ingredients.length + 1).padStart(2, '0')}`,
      name: '',
      category: 'COFFEE_TEA',
      unit: 'kg',
      quantity: 10,
      minStock: 3,
      supplier: '',
      updatedAt: new Date().toLocaleDateString('vi-VN'),
    });
  };

  const handleSaveIngredient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingIng || !editingIng.name.trim()) return;
    const stamped = { ...editingIng, updatedAt: new Date().toLocaleDateString('vi-VN') };
    if (isNewIng) {
      onUpdateIngredients([stamped, ...ingredients]);
    } else {
      onUpdateIngredients(ingredients.map((i) => (i.id === stamped.id ? stamped : i)));
    }
    setEditingIng(null);
  };

  const handleDeleteIngredient = (id: string) => {
    onUpdateIngredients(ingredients.filter((i) => i.id !== id));
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 text-xs">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <UtensilsCrossed className="w-5 h-5 text-sky-600 dark:text-cyan-400" />
            <span>QUẢN LÝ THỰC ĐƠN &amp; KHO NGUYÊN LIỆU</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Cập nhật món ăn/thức uống, bật tắt trạng thái hết món đồng bộ lên Menu khách hàng và theo dõi tồn kho pha chế.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-1 gap-1">
            <button
              type="button"
              onClick={() => setSubTab('MENU')}
              className={`px-3.5 py-2 rounded-lg font-bold cursor-pointer whitespace-nowrap ${
                subTab === 'MENU'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Thực Đơn ({menuItems.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('INVENTORY')}
              className={`px-3.5 py-2 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                subTab === 'INVENTORY'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>Kho Nguyên Liệu ({ingredients.length})</span>
              {lowStockCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[10px] font-mono">
                  {lowStockCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Filter & Create Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 min-w-[240px] flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-500 mr-2 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={subTab === 'MENU' ? 'Tìm mã món, tên món...' : 'Tìm nguyên liệu, nhà cung cấp...'}
              className="w-full bg-transparent text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          {subTab === 'MENU' && (
            <div className="flex flex-wrap gap-1.5">
              {[{ id: 'ALL', name: 'Tất cả' }, ...categories].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategoryFilter(c.id)}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    categoryFilter === c.id
                      ? 'bg-amber-500/20 border-amber-400 text-amber-800 dark:text-amber-200'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {subTab === 'MENU' && isAdmin && onAddMenuCategory && (
            <button
              type="button"
              onClick={() => setShowManageCategoriesModal(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-800 dark:text-amber-200 font-bold cursor-pointer whitespace-nowrap"
            >
              <FolderPlus className="w-4 h-4" />
              <span>Nhóm Món</span>
            </button>
          )}
          <button
            type="button"
            onClick={subTab === 'MENU' ? openAddMenu : openAddIngredient}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{subTab === 'MENU' ? 'Thêm Món Mới' : 'Thêm Nguyên Liệu'}</span>
          </button>
        </div>
      </div>

      {/* MENU MANAGEMENT */}
      {subTab === 'MENU' ? (
        <div className="space-y-4">
          {/* Quick Menu Stock & Sold Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-600 dark:text-slate-400">Món đang mở bán</div>
              <div className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300 font-mono tabular-nums mt-0.5">
                {menuStats.activeCount} / {menuItems.length}
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900/80 border border-amber-500/30">
              <div className="text-[11px] text-amber-300/80">Sắp hết (≤ 5 phần)</div>
              <div className="text-lg font-extrabold text-amber-700 dark:text-amber-300 font-mono tabular-nums mt-0.5">
                {menuStats.lowCount} món
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900/80 border border-rose-500/30">
              <div className="text-[11px] text-rose-300/80">Đã bán hết</div>
              <div className="text-lg font-extrabold text-rose-700 dark:text-rose-300 font-mono tabular-nums mt-0.5">
                {menuStats.soldOutCount} món
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900/80 border border-cyan-500/30">
              <div className="text-[11px] text-cyan-300/80">Tổng SL đã bán ra</div>
              <div className="text-lg font-extrabold text-sky-700 dark:text-cyan-300 font-mono tabular-nums mt-0.5">
                {menuStats.totalSold.toLocaleString('vi-VN')} phần
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase">
                    <th className="py-3 px-4">Mã</th>
                    <th className="py-3 px-4">Tên Món &amp; Mô Tả</th>
                    <th className="py-3 px-4">Nhóm</th>
                    <th className="py-3 px-4 text-right">Giá Bán</th>
                    <th className="py-3 px-4 text-center">Số Lượng Còn</th>
                    <th className="py-3 px-4 text-center">Đã Bán Ra</th>
                    <th className="py-3 px-4 text-center">Trạng Thái Menu</th>
                    <th className="py-3 px-4 text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                  {filteredMenu.map((item) => {
                    const soldOut = isMenuItemSoldOut(item);
                    const stockVal =
                      typeof item.stockQuantity === 'number' ? item.stockQuantity : 0;
                    const soldVal = item.soldQuantity ?? 0;
                    const isLowStock = !soldOut && stockVal <= 5;

                    return (
                      <tr key={item.id} className="hover:bg-slate-100 dark:hover:bg-slate-950/50">
                        <td className="py-3 px-4 font-mono font-bold text-sky-700 dark:text-cyan-300">{item.code}</td>
                        <td className="py-3 px-4 max-w-xs">
                          <div className="flex items-center gap-2.5">
                            <div className="w-10 h-10 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 overflow-hidden flex items-center justify-center shrink-0">
                              {sanitizeMenuImageUrl(item.imageUrl) ? (
                                <img
                                  src={sanitizeMenuImageUrl(item.imageUrl)}
                                  alt={item.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <ImageIcon className="w-4 h-4 text-slate-600" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                <span className="truncate">{item.name}</span>
                                {item.isSignature && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-semibold shrink-0">
                                    Signature
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-1 mt-0.5">
                                {item.description}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {resolveCategoryLabel(categories, item.category)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1">
                            <input
                              type="number"
                              min={0}
                              step={1000}
                              value={item.price}
                              onChange={(e) => updateMenuPrice(item.id, Number(e.target.value))}
                              aria-label={`Giá bán của ${item.name}`}
                              className="w-24 text-right font-mono font-bold text-xs text-amber-700 dark:text-amber-300 bg-transparent focus:outline-none tabular-nums"
                              title="Nhập giá bán mới (cập nhật tự động)"
                            />
                            <span className="text-[10px] text-amber-400 font-mono">đ</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-1">
                            <button
                              type="button"
                              onClick={() => adjustMenuStock(item.id, -1)}
                              className="w-6 h-6 rounded bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                              title="Giảm 1 phần"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <input
                              type="number"
                              min={0}
                              value={typeof item.stockQuantity === 'number' ? item.stockQuantity : 0}
                              onChange={(e) =>
                                updateMenuStockQuantity(item.id, Number(e.target.value))
                              }
                              aria-label={`Số lượng còn của ${item.name}`}
                              className={`w-14 text-center font-mono font-bold text-xs bg-transparent focus:outline-none tabular-nums ${
                                soldOut
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : isLowStock
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-emerald-700 dark:text-emerald-300'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => adjustMenuStock(item.id, 1)}
                              className="w-6 h-6 rounded bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                              title="Tăng 1 phần"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-sky-700 dark:text-cyan-300 tabular-nums whitespace-nowrap">
                          {soldVal}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => toggleMenuAvailability(item.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                              !soldOut
                                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                                : 'bg-rose-500/15 border-rose-500/35 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {!soldOut ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Đang bán</span>
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Đã bán hết</span>
                              </>
                            )}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setIsNewMenu(false);
                                setShowInlineCatForm(false);
                                setEditingMenu(item);
                              }}
                              className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 cursor-pointer"
                              title="Chỉnh sửa"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMenu(item.id)}
                              className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950 text-slate-600 dark:text-slate-400 hover:text-rose-300 cursor-pointer"
                              title="Xóa món"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* INVENTORY MANAGEMENT */
        <div className="space-y-4">
          {lowStockCount > 0 && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-500/35 flex items-center gap-2.5 text-rose-800 dark:text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>
                Có <strong>{lowStockCount}</strong> nguyên liệu đang ở mức tồn kho thấp cần nhập bổ sung cho Quầy Bar &amp; Bếp.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredIngredients.map((ing) => {
              const isLow = ing.quantity <= ing.minStock;
              return (
                <div
                  key={ing.id}
                  className={`p-4 rounded-2xl border space-y-3 ${
                    isLow
                      ? 'bg-rose-50 dark:bg-rose-950/15 border-rose-500/40'
                      : 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-mono text-sky-600 dark:text-cyan-400">
                        {ing.code} · {ING_CATEGORY_LABELS[ing.category]}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{ing.name}</h3>
                    </div>
                    {isLow && (
                      <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-700 dark:text-rose-300 text-[10px] font-bold shrink-0">
                        Sắp hết
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800/80">
                    <div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">Tồn kho hiện tại</div>
                      <div
                        className={`text-lg font-extrabold font-mono tabular-nums ${
                          isLow ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {ing.quantity} <span className="text-xs font-sans text-slate-700 dark:text-slate-300">{ing.unit}</span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Định mức tối thiểu: {ing.minStock} {ing.unit}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => adjustStock(ing.id, -1)}
                        className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-slate-950 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                        title="Xuất kho 1 đơn vị"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustStock(ing.id, 1)}
                        className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-slate-950 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                        title="Nhập kho 1 đơn vị"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 pt-1">
                    <span className="truncate">NCC: {ing.supplier || 'Nội bộ'}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewIng(false);
                          setEditingIng(ing);
                        }}
                        className="p-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteIngredient(ing.id)}
                        className="p-1 text-slate-600 dark:text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal Add/Edit Menu Item */}
      {editingMenu && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingMenu(null)}
        >
          <form
            onSubmit={handleSaveMenu}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 p-5 space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto custom-scrollbar"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isNewMenu ? 'Thêm Món Mới Vào Thực Đơn' : `Chỉnh Sửa: ${editingMenu.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingMenu(null)}
                className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">Mã món</label>
                <input
                  type="text"
                  value={editingMenu.code}
                  onChange={(e) => setEditingMenu({ ...editingMenu, code: e.target.value })}
                  className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white font-mono"
                  required
                />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-[11px] text-slate-600 dark:text-slate-400">Nhóm thực đơn</label>
                  {isAdmin && onAddMenuCategory && (
                    <button
                      type="button"
                      onClick={() => setShowInlineCatForm((v) => !v)}
                      className="text-[10px] font-bold text-amber-700 dark:text-amber-300 hover:text-amber-200 cursor-pointer"
                    >
                      + Tạo nhóm mới
                    </button>
                  )}
                </div>
                <select
                  value={editingMenu.category}
                  onChange={(e) => {
                    const nextCatId = e.target.value as MenuCategory;
                    const found = categories.find((c) => c.id === nextCatId);
                    setEditingMenu({
                      ...editingMenu,
                      category: nextCatId,
                      ...(found && typeof found.supportsDrinkOptions === 'boolean'
                        ? { supportsDrinkOptions: found.supportsDrinkOptions }
                        : {}),
                    });
                  }}
                  className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {showInlineCatForm && isAdmin && onAddMenuCategory && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/35 p-3 space-y-2">
                <div className="text-[11px] font-bold text-amber-800 dark:text-amber-200">
                  Thêm nhóm món mới
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={inlineCatName}
                    onChange={(e) => setInlineCatName(e.target.value)}
                    placeholder="Tên nhóm (VD: Sinh Tố, Đá Xay, Ăn Vặt...)"
                    className="flex-1 min-w-[160px] rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inlineCatIsDrink}
                      onChange={(e) => setInlineCatIsDrink(e.target.checked)}
                      className="accent-cyan-500"
                    />
                    <span>Đồ uống</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleCreateInlineCategory}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px] cursor-pointer"
                  >
                    Tạo nhóm
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">Tên món</label>
              <input
                type="text"
                value={editingMenu.name}
                onChange={(e) => setEditingMenu({ ...editingMenu, name: e.target.value })}
                placeholder="Ví dụ: Trà Sen Vàng Kem Cheese"
                className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                required
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">Giá bán (VNĐ)</label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={editingMenu.price}
                  onChange={(e) =>
                    setEditingMenu({ ...editingMenu, price: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white font-mono"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">SL còn mở bán</label>
                <input
                  type="number"
                  min={0}
                  value={
                    typeof editingMenu.stockQuantity === 'number'
                      ? editingMenu.stockQuantity
                      : 0
                  }
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value) || 0);
                    setEditingMenu({
                      ...editingMenu,
                      stockQuantity: val,
                      isAvailable: val > 0,
                    });
                  }}
                  className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300 font-mono font-bold"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">SL đã bán ra</label>
                <input
                  type="number"
                  min={0}
                  value={editingMenu.soldQuantity ?? 0}
                  onChange={(e) =>
                    setEditingMenu({
                      ...editingMenu,
                      soldQuantity: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-sky-700 dark:text-cyan-300 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">Làm (phút)</label>
                <input
                  type="number"
                  min={1}
                  value={editingMenu.prepMinutes}
                  onChange={(e) =>
                    setEditingMenu({ ...editingMenu, prepMinutes: Number(e.target.value) || 3 })
                  }
                  className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white font-mono"
                />
              </div>
            </div>

            <MenuImagePicker
              value={editingMenu.imageUrl}
              onChange={(nextUrl) =>
                setEditingMenu((prev) => (prev ? { ...prev, imageUrl: nextUrl } : prev))
              }
            />

            <div>
              <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">Mô tả chi tiết</label>
              <textarea
                rows={3}
                value={editingMenu.description}
                onChange={(e) => setEditingMenu({ ...editingMenu, description: e.target.value })}
                className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingMenu.supportsDrinkOptions)}
                  onChange={(e) =>
                    setEditingMenu({ ...editingMenu, supportsDrinkOptions: e.target.checked })
                  }
                  className="rounded accent-cyan-500"
                />
                <span>Cho phép chọn Size / Đường / Đá / Topping</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingMenu.isSignature)}
                  onChange={(e) =>
                    setEditingMenu({ ...editingMenu, isSignature: e.target.checked })
                  }
                  className="rounded accent-amber-500"
                />
                <span>Đánh dấu Món Đặc Sắc</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditingMenu(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold cursor-pointer"
              >
                Lưu Món
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Add/Edit Ingredient */}
      {editingIng && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingIng(null)}
        >
          <form
            onSubmit={handleSaveIngredient}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
                <span>{isNewIng ? 'Thêm Nguyên Liệu Kho' : 'Cập Nhật Nguyên Liệu'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingIng(null)}
                className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">Mã nguyên liệu</label>
                <input
                  type="text"
                  value={editingIng.code}
                  onChange={(e) => setEditingIng({ ...editingIng, code: e.target.value })}
                  className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white font-mono"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">Nhóm</label>
                <select
                  value={editingIng.category}
                  onChange={(e) =>
                    setEditingIng({
                      ...editingIng,
                      category: e.target.value as FnbIngredientCategory,
                    })
                  }
                  className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  {Object.entries(ING_CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">Tên nguyên liệu</label>
              <input
                type="text"
                value={editingIng.name}
                onChange={(e) => setEditingIng({ ...editingIng, name: e.target.value })}
                className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                required
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">Số lượng</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={editingIng.quantity}
                  onChange={(e) =>
                    setEditingIng({ ...editingIng, quantity: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">Định mức báo</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={editingIng.minStock}
                  onChange={(e) =>
                    setEditingIng({ ...editingIng, minStock: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">Đơn vị</label>
                <input
                  type="text"
                  value={editingIng.unit}
                  onChange={(e) => setEditingIng({ ...editingIng, unit: e.target.value })}
                  className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">Nhà cung cấp</label>
              <input
                type="text"
                value={editingIng.supplier || ''}
                onChange={(e) => setEditingIng({ ...editingIng, supplier: e.target.value })}
                className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditingIng(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold cursor-pointer"
              >
                Lưu Nguyên Liệu
              </button>
            </div>
          </form>
        </div>
      )}
      {isAdmin && onAddMenuCategory && (
        <AdminManageCategoriesModal
          isOpen={showManageCategoriesModal}
          categories={categories}
          onClose={() => setShowManageCategoriesModal(false)}
          onAddCategory={onAddMenuCategory}
          onDeleteCategory={onDeleteMenuCategory}
        />
      )}
    </div>
  );
};
