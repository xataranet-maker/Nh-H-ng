import React, { useEffect, useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import {
  Printer,
  Download,
  CheckCircle2,
  Clock,
  FileText,
  Sparkles,
  Loader2,
  Smartphone,
  LayoutGrid,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  X,
  Lock,
  Share2,
  Copy,
  Check,
  Globe,
  ExternalLink,
  LogIn,
  Layers,
  ChefHat,
  Volume2,
  UtensilsCrossed,
  BarChart3,
  Truck,
} from 'lucide-react';
import { getPublicShareOrigin } from '../../lib/staffQr';

interface AppCatalogBrochureProps {
  onClose?: () => void;
  isModal?: boolean;
  isPublicView?: boolean;
  onBackToLogin?: () => void;
}

type CatalogGroupId = 'POS_HOME' | 'MENU_ANALYTICS' | 'PAYMENT' | 'DELIVERY' | 'MOBILE_CUSTOMER';

interface CatalogTabItem {
  id: string;
  order: string;
  groupId: CatalogGroupId;
  tabPath: string;
  title: string;
  subtitle: string;
  accentHex: string;
  imageSrc: string;
  isPortrait?: boolean;
  functions: string[];
  utilities: string[];
}

interface CatalogGroupMeta {
  id: CatalogGroupId;
  code: string;
  title: string;
  description: string;
  accentHex: string;
}

const CATALOG_GROUPS: CatalogGroupMeta[] = [
  {
    id: 'POS_HOME',
    code: 'PHẦN I',
    title: 'Trang Chủ, Sơ Đồ Bàn, Quầy Bar & Bếp (POS / KDS)',
    description:
      'Quản lý danh sách bàn theo nhân viên phụ trách, hàng đợi pha chế Bar & Bếp thời gian thực, cảnh báo đơn mới bằng giọng đọc và gọi phục vụ tại bàn.',
    accentHex: '#22d3ee',
  },
  {
    id: 'MENU_ANALYTICS',
    code: 'PHẦN II',
    title: 'Thực Đơn, Kho Nguyên Liệu & Biểu Đồ Bán Chạy',
    description:
      'Điều chỉnh giá bán, trạng thái mở/hết món đồng bộ ra Menu QR, theo dõi định mức kho pha chế/bếp và phân tích Top món bán chạy theo nhóm.',
    accentHex: '#34d399',
  },
  {
    id: 'PAYMENT',
    code: 'PHẦN III',
    title: 'Hóa Đơn Điện Tử, Trạm Thanh Toán & Màn Hình Nghỉ',
    description:
      'In hóa đơn nhiệt hiển thị chi tiết topping, giảm giá chia sẻ mạng xã hội, đóng dấu xác nhận thanh toán VietQR, gửi hóa đơn Zalo/Facebook và màn hình chờ thương hiệu.',
    accentHex: '#f59e0b',
  },
  {
    id: 'DELIVERY',
    code: 'PHẦN IV',
    title: 'Quản Lý Giao Đơn & Định Tuyến Bản Đồ Thực Tế',
    description:
      'Theo dõi tiến độ đơn giao tận nơi, tự động định vị khoảng cách, vẽ lộ trình từ cửa hàng tới khách hàng, chỉ dẫn từng chặng và thu tiền VietQR.',
    accentHex: '#38bdf8',
  },
  {
    id: 'MOBILE_CUSTOMER',
    code: 'PHẦN V',
    title: 'Mobile Khách Hàng — Quét QR Chọn Bàn & Tự Chọn Món',
    description:
      'Trải nghiệm gọi món trực tiếp trên điện thoại cho khách tại quán: quét mã QR nhận diện bàn và tự động lưu, tự chuyển về Tất cả khi thoát quét, chọn món, gọi nhân viên phụ trách và gửi đơn.',
    accentHex: '#2dd4bf',
  },
];

const CATALOG_ITEMS: CatalogTabItem[] = [
  // PHẦN I: TRANG CHỦ, BÀN, BẾP & ÂM THANH CẢNH BÁO
  {
    id: 'home_tables_receipts',
    order: '01',
    groupId: 'POS_HOME',
    tabPath: 'TRANG CHỦ › BÀN ĐẶT MÓN & HÓA ĐƠN',
    title: 'Trang Chủ — Danh Sách Bàn Theo Nhân Viên & Lịch Sử Hóa Đơn',
    subtitle:
      'Theo dõi chi tiết bàn khách đặt theo từng nhân viên phụ trách, cấu hình VietQR, giảm giá chia sẻ và lưu trữ hóa đơn đầy đủ',
    accentHex: '#22d3ee',
    imageSrc: '/assets/aistudio/TRANG_CH__1c016d10.png',
    functions: [
      'Hiển thị danh sách từng bàn (Bàn 01, Bàn 02, Bàn 03...) kèm họ tên & mã nhân viên phụ trách, trạng thái bàn và danh sách món khách đang gọi.',
      'Thanh công cụ quản trị nhanh: + Thêm Bàn, Phân Công NV Bàn, Nhóm Món, Thêm Món, Ngân Hàng & STK (VietQR), Chia Sẻ Giảm Giá (-10k) và chuyển Tab Thanh Toán.',
      'Khu vực Hóa Đơn Khách Hàng Đã Lưu Đầy Đủ hiển thị mã hóa đơn, bàn, thu ngân, tiền khách đưa, tiền thừa, phương thức Tiền mặt / QR Bank và nút Xem & In HĐ.',
    ],
    utilities: [
      'Quản lý và thu ngân nắm ngay tình hình phục vụ của từng bàn và doanh thu từng hóa đơn trên một màn hình duy nhất.',
      'Tự động đưa bàn về trạng thái "Bàn trống · Chờ khách" và "Sẵn sàng đón khách" ngay sau khi hoàn tất thanh toán.',
    ],
  },
  {
    id: 'pos_kds_tables_queue',
    order: '02',
    groupId: 'POS_HOME',
    tabPath: 'MENU CHỌN MÓN › QUẢN LÝ BÀN & BẾP',
    title: 'Quản Lý Bàn, Quầy Bar & Bếp (POS / KDS)',
    subtitle:
      'Phân khu vực bàn (Sân Vườn, Máy Lạnh, Quầy Bar, Mang Về) và điều phối hàng đợi pha chế theo thời gian thực',
    accentHex: '#34d399',
    imageSrc: '/assets/aistudio/B_P_1f15dab9.png',
    functions: [
      '4 thẻ KPI trực quan đầu màn hình: Bàn đang phục vụ, Đơn Bếp / Bar chờ, Tổng tiền chưa thanh toán và Tổng tiền đã thu trong ngày.',
      'Sơ Đồ Bàn & Khu Vực lọc nhanh theo khu (Tất cả khu, SÂN VƯỜN, MÁY LẠNH, QUẦY BAR, MANG VỀ), cho phép Gán NV / Đổi NV, + Gọi món, Hóa đơn, In QR bàn và Đặt bàn.',
      'Hàng Đợi Quầy Bar & Bếp lọc theo trạng thái (Đang xử lý, Chờ nhận, Đang làm, Sẵn sàng, Đã thu tiền) kèm chi tiết Size, Đường, Đá, Topping và nút Hoàn Tất Món / Thanh Toán.',
    ],
    utilities: [
      'Đồng bộ tức thì mọi đơn khách tự đặt qua QR tại bàn thẳng tới màn hình Quầy Bar & Bếp mà không cần ghi giấy.',
      'Giảm tối đa nhầm lẫn giữa các bàn và các yêu cầu tùy chỉnh đồ uống/món ăn trong khung giờ cao điểm.',
    ],
  },
  {
    id: 'audio_new_order_alert',
    order: '03',
    groupId: 'POS_HOME',
    tabPath: 'BẾP & TRANG CHỦ › THÔNG BÁO ĐƠN MỚI',
    title: 'Cảnh Báo Đơn Hàng Mới Bằng Âm Thanh & Giọng Đọc',
    subtitle:
      'Phát chuông và đọc chi tiết đơn vừa đặt tại Trang Chủ và Bếp để Barista & Bếp tiếp nhận ngay lập tức',
    accentHex: '#f59e0b',
    imageSrc: '/assets/aistudio/G_I_M_N__M_THANH_ff912f0f.png',
    functions: [
      'Tự động hiển thị khung cảnh báo nổi bật màu vàng cam ngay khi có đơn hàng mới (Tại bàn, Mang về / Giao hàng) kèm tổng tiền và danh sách từng món.',
      'Hệ thống tự động phát âm thanh chuông báo và đọc to thông tin đơn hàng bằng giọng nói tiếng Việt rõ ràng.',
      'Cung cấp các nút xử lý tức thì: Nhận & Pha/Nấu, Đọc lại đơn, Tắt âm, Hóa đơn và Xác nhận & Tắt âm thanh.',
    ],
    utilities: [
      'Quầy Bar và Bếp không bao giờ bỏ sót đơn khách đặt ngay cả khi đang tập trung pha chế hoặc chế biến.',
      'Rút ngắn đáng kể thời gian chờ đợi món của khách và tăng hiệu suất xoay vòng bàn.',
    ],
  },
  {
    id: 'table_staff_call_alert',
    order: '04',
    groupId: 'POS_HOME',
    tabPath: 'BẾP & PHỤC VỤ › GỌI NHÂN VIÊN THEO BÀN',
    title: 'Gọi Nhân Viên Phục Vụ Theo Bàn Bằng Âm Thanh & Giọng Đọc',
    subtitle:
      'Khi khách bấm "Gọi Phục Vụ" trên Menu QR, hệ thống báo về Trang Chủ và Bếp kèm tên nhân viên phụ trách & tên bàn',
    accentHex: '#2dd4bf',
    imageSrc: '/assets/aistudio/G_I_NH_N_VI_N_8bc17e8c.png',
    functions: [
      'Hiển thị banner cảnh báo xanh nổi bật (CÓ BÀN ĐANG GỌI PHỤC VỤ) cùng mã yêu cầu (CALL-...), tên bàn, khách hàng và nhân viên phụ trách bàn đó.',
      'Phát âm thanh và đọc giọng nói thông báo chính xác tên nhân viên được Admin phân công và số bàn đang yêu cầu hỗ trợ (VD: Bàn 02).',
      'Thẻ bàn trên sơ đồ tự động nhấp nháy trạng thái "Đang gọi NV"; nhân viên bấm "Đã tiếp nhận ra bàn", "Đọc lại lời gọi" hoặc "Tắt âm" sau khi xử lý.',
    ],
    utilities: [
      'Cấu hình đồng bộ giống hệ thống gọi món, giúp khách hàng được phục vụ văn minh, nhanh chóng mà không phải gọi lớn.',
      'Gắn rõ trách nhiệm phục vụ cho từng nhân viên theo cấu hình phân công bàn của Admin.',
    ],
  },

  // PHẦN II: THỰC ĐƠN, KHO NGUYÊN LIỆU & BIỂU ĐỒ BÁN CHẠY
  {
    id: 'menu_stock_management',
    order: '05',
    groupId: 'MENU_ANALYTICS',
    tabPath: 'THỰC ĐƠN & KHO › QUẢN LÝ THỰC ĐƠN',
    title: 'Quản Lý Thực Đơn, Giá Bán & Trạng Thái Mở / Hết Món',
    subtitle:
      'Cập nhật đơn giá, số lượng phục vụ còn lại trong ngày và đồng bộ trạng thái món lên Menu Khách Chọn Món',
    accentHex: '#34d399',
    imageSrc: '/assets/aistudio/KHO_d431d05c.png',
    functions: [
      'Thống kê trực tiếp: Món đang mở bán, Sắp hết (≤ 5 phần), Đã bán hết và Tổng SL đã bán ra toàn quán.',
      'Lọc nhanh theo nhóm món (Tất cả, Cà Phê, Trà & Trà Sữa, Món Chính, Bánh Ngọt) hoặc tìm kiếm theo mã/tên món.',
      'Chỉnh sửa giá bán trực tiếp trên bảng, tăng/giảm nhanh Số lượng còn (- / +), bật tắt Trạng thái Menu (Đang bán / Hết món), tạo + Nhóm Món và + Thêm Món Mới.',
    ],
    utilities: [
      'Mọi thay đổi về giá bán, món mới hoặc trạng thái hết món được cập nhật tức thì ra Menu QR khách đặt.',
      'Kiểm soát chính xác số lượng đã bán ra từng món để đối chiếu doanh thu cuối ca.',
    ],
  },
  {
    id: 'ingredient_inventory',
    order: '06',
    groupId: 'MENU_ANALYTICS',
    tabPath: 'THỰC ĐƠN & KHO › KHO NGUYÊN LIỆU',
    title: 'Quản Lý Kho Nguyên Liệu Quầy Bar & Bếp',
    subtitle:
      'Theo dõi tồn kho cà phê, trà, sữa, thực phẩm bếp, ly bao bì và cảnh báo nguyên liệu sắp hết dưới định mức',
    accentHex: '#f43f5e',
    imageSrc: '/assets/aistudio/KHO_2_e3d31703.png',
    functions: [
      'Hiển thị danh sách thẻ nguyên liệu trực quan theo nhóm (Cà Phê & Trà, Sữa & Kem, Nguyên Liệu Bếp, Ly & Bao Bì) kèm đơn vị tính (kg, lít, hộp, lốc) và tên Nhà cung cấp (NCC).',
      'Tự động phát hiện và hiển thị dải cảnh báo đỏ đầu trang kèm nhãn "Sắp hết" khi tồn kho hiện tại thấp hơn định mức tối thiểu.',
      'Tích hợp nút nhập/xuất nhanh (- / +), chỉnh sửa thông tin, xóa hoặc + Thêm Nguyên Liệu mới vào kho.',
    ],
    utilities: [
      'Giúp quản lý và quầy Bar/Bếp chủ động kế hoạch nhập hàng kịp thời, không bị thiếu hụt nguyên liệu pha chế giờ cao điểm.',
      'Minh bạch định mức tồn kho tối thiểu và nhà cung cấp cho từng mặt hàng.',
    ],
  },
  {
    id: 'bestseller_analytics',
    order: '07',
    groupId: 'MENU_ANALYTICS',
    tabPath: 'THỐNG KÊ › BIỂU ĐỒ BÁN CHẠY',
    title: 'Biểu Đồ Chỉ Số Bán Chạy & Tỷ Trọng Nhóm Món',
    subtitle:
      'Phân tích Top 10 món bán chạy nhất, đường định mức trung bình, tỷ trọng doanh thu theo nhóm món & Top 3 dẫn đầu',
    accentHex: '#f59e0b',
    imageSrc: '/assets/aistudio/BI_U____0e40d59f.png',
    functions: [
      'Chuyển đổi linh hoạt số liệu theo "Số lượng bán" hoặc "Doanh thu", chế độ hiển thị "Biểu đồ cột" hoặc "Thanh ngang" và mở nhanh sang "Thực đơn & Kho".',
      'Lọc chi tiết theo từng nhóm (Tất cả món, Cà Phê, Trà & Trà Sữa, Món Chính, Bánh Ngọt) với thẻ nổi bật món dẫn đầu (số phần đã bán, tồn còn lại, doanh thu).',
      'Biểu đồ cột Top 10 kèm đường tham chiếu trung bình (TB), biểu đồ tròn Tỷ Trọng Theo Nhóm Món và bảng xếp hạng Top 3 Món Bán Chạy Nhất.',
    ],
    utilities: [
      'Đánh giá chính xác nhóm đồ uống/món ăn mang lại doanh thu chủ lực cho QUỲNH TEA.',
      'Hỗ trợ ra quyết định điều chỉnh thực đơn, combo khuyến mãi và nhập nguyên liệu hợp lý.',
    ],
  },

  // PHẦN III: HÓA ĐƠN ĐIỆN TỬ & TRẠM THANH TOÁN
  {
    id: 'thermal_receipt_share',
    order: '08',
    groupId: 'PAYMENT',
    tabPath: 'THANH TOÁN › HÓA ĐƠN NHIỆT & CHIA SẺ',
    title: 'Hóa Đơn Điện Tử, Chi Tiết Topping, VietQR & Chia Sẻ',
    subtitle:
      'Hiển thị rõ tiền món, tiền topping, giảm giá chia sẻ mạng xã hội, dấu "ĐÃ THANH TOÁN", mã VietQR và gửi qua Zalo/Facebook',
    accentHex: '#f59e0b',
    imageSrc: '/assets/aistudio/H_A___N_e80495f3.png',
    isPortrait: true,
    functions: [
      'Mẫu hóa đơn nhiệt chuẩn QUỲNH TEA - TEA & CAFE hiển thị địa chỉ, số bàn, nhân viên phục vụ, khách hàng, thu ngân, mã giao dịch, đơn giá từng món và số tiền topping chi tiết.',
      'Tự động tính tổng thanh toán (bao gồm khấu trừ ưu đãi giảm giá khi khách chia sẻ trang lên mạng xã hội theo cấu hình Admin), tiền khách đưa và tiền thừa trả khách.',
      'Đóng dấu mộc đỏ ĐÃ THANH TOÁN kèm mã QR VietQR ngân hàng và các nút thao tác: In Hóa Đơn, Gửi qua Zalo, Facebook, App ĐT, Chép link Zalo, Chép chữ.',
    ],
    utilities: [
      'Minh bạch chi tiết tiền đồ uống, tiền topping và giảm giá trên từng hóa đơn trước khi giao cho khách.',
      'Hỗ trợ vừa in bill giấy vừa gửi hóa đơn điện tử nhanh chóng qua Zalo hoặc mạng xã hội.',
    ],
  },
  {
    id: 'payment_kiosk_screensaver',
    order: '09',
    groupId: 'PAYMENT',
    tabPath: 'TRẠM THANH TOÁN › MÀN HÌNH NGHỈ',
    title: 'Trạm Thanh Toán QR & Màn Hình Nghỉ Thương Hiệu QUỲNH TEA',
    subtitle:
      'Màn hình chờ sinh động với nhận diện QUỲNH TEA, đồng hồ thời gian thực và thông báo giao dịch vừa thanh toán',
    accentHex: '#10b981',
    imageSrc: '/assets/aistudio/M_N_H_NH_NGH__75ec673a.png',
    functions: [
      'Tự động chuyển sang chế độ màn hình nghỉ thẩm mỹ cao khi trạm thanh toán chưa có thao tác mới, nổi bật logo QUỲNH TEA · BISTRO · TEA & CAFE cùng hiệu ứng trái cây, lá trà & đá viên.',
      'Hiển thị đồng hồ kỹ thuật số cỡ lớn, lịch thứ/ngày hiện tại và dòng thông báo xác nhận giao dịch mới hoàn tất (VD: Vừa thanh toán: Bàn 03 · 112.000đ (CASH)).',
      'Chạm hoặc click bất kỳ điểm nào trên màn hình để mở lại ngay Trạm Thanh Toán & Hóa Đơn QR.',
    ],
    utilities: [
      'Biến màn hình phụ hoặc máy tính bảng tại quầy thu ngân thành bảng hiển thị thương hiệu chuyên nghiệp và thông báo thanh toán cho khách.',
      'Giúp khách hàng đứng tại quầy dễ dàng nhìn thấy xác nhận thanh toán vừa hoàn tất.',
    ],
  },

  // PHẦN IV: QUẢN LÝ GIAO ĐƠN & BẢN ĐỒ
  {
    id: 'delivery_map_routing',
    order: '10',
    groupId: 'DELIVERY',
    tabPath: 'QUẢN LÝ GIAO ĐƠN › BẢN ĐỒ & LỘ TRÌNH',
    title: 'Quản Lý Giao Đơn & Định Tuyến Bản Đồ Thực Tế',
    subtitle:
      'Tìm kiếm đơn giao hàng, đo quãng đường (km), thời gian dự kiến, vẽ tuyến đường từ cửa hàng tới khách và chỉ dẫn từng chặng',
    accentHex: '#38bdf8',
    imageSrc: '/assets/aistudio/GIAO___N_3fde13c3.png',
    functions: [
      'Danh sách đơn giao hàng bên trái kèm bộ lọc trạng thái (Tất cả, Chờ xác nhận, Chuẩn bị, Đang giao, Đã giao, Đã hủy) và thanh tìm theo mã đơn, tên khách, SĐT, địa chỉ.',
      'Bản đồ OpenStreetMap/Leaflet tương tác gắn ghim CH (Cửa hàng) tới KH (Địa chỉ khách), tự động tính Tổng số km giao hàng, Thời gian dự kiến (phút) và Tuyến đường chính.',
      'Hiển thị chi tiết "LỘ TRÌNH ĐI THEO ĐƯỜNG NÀO" theo từng chặng rẽ kèm nút Hóa Đơn & QR Thanh Toán, Tính lại đường và Mở Map lớn.',
    ],
    utilities: [
      'Shipper nắm bắt ngay tuyến đường ngắn và chính xác nhất để giao trà/cafe tới tay khách hàng nhanh chóng.',
      'Tích hợp sẵn hóa đơn và mã QR thu tiền ngay trong màn hình giao đơn để đối soát thanh toán tại chỗ.',
    ],
  },

  // PHẦN V: MOBILE KHÁCH HÀNG (QUÉT QR CHỌN BÀN & CHỌN MÓN)
  {
    id: 'customer_mobile_qr_table',
    order: '11',
    groupId: 'MOBILE_CUSTOMER',
    tabPath: 'MOBILE KHÁCH HÀNG › QUÉT QR CHỌN BÀN',
    title: 'Quét Mã QR Chọn Bàn & Tự Động Lưu Trên Mobile',
    subtitle:
      'Camera quét trực tiếp mã QR dán trên bàn, đổi camera hoặc tải ảnh QR, chọn bàn thủ công và tự chuyển về tab Tất cả khi thoát',
    accentHex: '#2dd4bf',
    imageSrc: '/assets/aistudio/Screenshot_2026-12-04-17-14-49-067_com.android.chrome_ebfa0ff2.jpg',
    isPortrait: true,
    functions: [
      'Mở khung camera quét trực tiếp mã QR dán trên mặt bàn, hỗ trợ nút Đổi Camera (trước/sau) và nút Tải ảnh QR có sẵn từ điện thoại.',
      'Chuyển đổi linh hoạt giữa 2 tab "Camera Quét QR" và "Chọn Bàn Thủ Công", kèm nhãn Tự động lưu để ghi nhớ bàn cho các lần đặt tiếp theo.',
      'Nếu khách mở mục Quét QR nhưng không quét mà bấm Đóng/thoát, hệ thống tự động chuyển về tab "Tất cả" để tiếp tục xem menu.',
    ],
    utilities: [
      'Khách ngồi tại quán chỉ mất 2 giây quét mã để định danh chính xác số bàn và nhân viên phụ trách mà không cần cài đặt ứng dụng.',
      'Tránh gián đoạn trải nghiệm trên di động khi khách bấm thoát màn hình quét mã là quay ngay về danh sách món đầy đủ.',
    ],
  },
  {
    id: 'customer_mobile_menu_order',
    order: '12',
    groupId: 'MOBILE_CUSTOMER',
    tabPath: 'MOBILE KHÁCH HÀNG › MENU CHỌN MÓN & GỌI NV',
    title: 'Giao Diện Mobile Chọn Món, Gọi NV Bàn & Xem Đơn',
    subtitle:
      'Hiển thị số bàn, gọi đích danh nhân viên phục vụ, tìm kiếm nhanh, xem tồn kho & thời gian pha chế và giỏ hàng Xem Đơn',
    accentHex: '#34d399',
    imageSrc: '/assets/aistudio/Screenshot_2026-12-04-17-15-04-962_com.android.chrome_c3f50afb.jpg',
    isPortrait: true,
    functions: [
      'Hiển thị bàn đang ngồi (ví dụ Bàn 01), nút "Gọi NV (tên nhân viên phụ trách bàn)", bộ lọc Món Đặc Sắc và thanh tìm kiếm món nhanh.',
      'Thẻ món trên Mobile hiển thị rõ nhãn SIGNATURE, số phần còn lại (Còn 28, Còn 22...), thời gian dự kiến (4 phút) và nút + Chọn trực tiếp.',
      'Thanh điều hướng dưới cùng (Quét QR, Tất cả, Cà phê, Trà, Món Âu, Bánh ngọt) cùng nút nổi Gọi NV và giỏ hàng Xem Đơn thao tác một tay.',
    ],
    utilities: [
      'Khách hàng tự chủ động xem món còn sẵn, tùy chọn size/topping và gửi đơn trực tiếp tới Quầy Bar/Bếp không cần chờ ghi order.',
      'Kết nối tức thì tới đúng nhân viên phục vụ của bàn bằng cảnh báo giọng đọc, nâng cao tốc độ phục vụ giờ cao điểm.',
    ],
  },
];

export const AppCatalogBrochure: React.FC<AppCatalogBrochureProps> = ({
  onClose,
  isModal = false,
  isPublicView = false,
  onBackToLogin,
}) => {
  const fullCatalogRef = useRef<HTMLDivElement | null>(null);
  const groupRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [activeGroupFilter, setActiveGroupFilter] = useState<'ALL' | CatalogGroupId>('ALL');
  const [previewItem, setPreviewItem] = useState<CatalogTabItem | null>(null);
  const [zoomScale, setZoomScale] = useState<number>(1);
  const previewViewportRef = useRef<HTMLDivElement | null>(null);
  const dragPanRef = useRef<{
    isDown: boolean;
    hasDragged: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  }>({
    isDown: false,
    hasDragged: false,
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    scrollTop: 0,
  });
  const [isDraggingPan, setIsDraggingPan] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const openPreview = (item: CatalogTabItem) => {
    setPreviewItem(item);
    setZoomScale(1);
    if (previewViewportRef.current) {
      previewViewportRef.current.scrollTo({ top: 0, left: 0 });
    }
  };

  const navigatePreview = (direction: -1 | 1) => {
    if (!previewItem) return;
    const idx = CATALOG_ITEMS.findIndex((i) => i.id === previewItem.id);
    if (idx === -1) return;
    const nextIdx = (idx + direction + CATALOG_ITEMS.length) % CATALOG_ITEMS.length;
    openPreview(CATALOG_ITEMS[nextIdx]);
  };

  const navigatePreviewRef = useRef(navigatePreview);
  navigatePreviewRef.current = navigatePreview;

  useEffect(() => {
    if (!previewItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewItem(null);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigatePreviewRef.current(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigatePreviewRef.current(1);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setZoomScale((z) => Math.min(4, Number((z + 0.25).toFixed(2))));
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        setZoomScale((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
      } else if (e.key === '0') {
        e.preventDefault();
        setZoomScale(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewItem]);

  const promoUrl = useMemo(() => {
    return `${getPublicShareOrigin()}?catalog=1`;
  }, []);

  const shareText =
    'Khám phá Catalog tính năng QUỲNH TEA V2.1 — Quản lý Bàn & Bếp POS/KDS, Cảnh báo giọng đọc, Thực đơn & Kho, Biểu đồ bán chạy, Hóa đơn VietQR, Giao đơn bản đồ & Mobile Khách hàng quét QR chọn bàn.';

  const handleCopyPromoLink = async () => {
    try {
      await navigator.clipboard.writeText(promoUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Fallback copy via temporary input
      const input = document.createElement('input');
      input.value = promoUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const visibleGroups = useMemo(() => {
    if (activeGroupFilter === 'ALL') return CATALOG_GROUPS;
    return CATALOG_GROUPS.filter((g) => g.id === activeGroupFilter);
  }, [activeGroupFilter]);

  const waitForImagesReady = async (root: HTMLElement) => {
    const imgs = Array.from(root.querySelectorAll('img'));
    await Promise.all(
      imgs.map(
        (img) =>
          new Promise<void>((resolve) => {
            if (img.complete && img.naturalWidth > 0) {
              resolve();
              return;
            }
            const done = () => resolve();
            img.addEventListener('load', done, { once: true });
            img.addEventListener('error', done, { once: true });
            window.setTimeout(done, 4000);
          })
      )
    );
  };

  const sanitizeClonedStylesForHtml2Canvas = (clonedDoc: Document) => {
    // Prevent html2canvas from crashing when encountering Tailwind v4 oklab()/oklch() functions in page stylesheets
    const styleEls = Array.from(clonedDoc.querySelectorAll('style'));
    styleEls.forEach((styleEl) => {
      try {
        const txt = styleEl.textContent || '';
        if (txt.includes('oklab(') || txt.includes('oklch(')) {
          styleEl.textContent = txt
            .replace(/oklch\([^)]*\)/gi, 'rgba(148, 163, 184, 0.25)')
            .replace(/oklab\([^)]*\)/gi, 'rgba(148, 163, 184, 0.25)');
        }
      } catch {
        // ignore read-only sheets
      }
    });
  };

  const exportElementToPng = async (el: HTMLElement | null, key: string, filename: string) => {
    if (!el || exportingKey) return;
    setExportingKey(key);
    setExportError(null);
    try {
      await waitForImagesReady(el);
      const rect = el.getBoundingClientRect();
      // Keep canvas well under mobile/desktop GPU height limit (16,384px)
      const safeScale = rect.height > 8500 ? 1 : rect.height > 4800 ? 1.35 : 1.75;
      const canvas = await html2canvas(el, {
        scale: safeScale,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#020617',
        logging: false,
        onclone: sanitizeClonedStylesForHtml2Canvas,
      });
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      console.error('Catalog PNG Export Error:', err);
      setExportError(
        `Không thể tạo ảnh PNG toàn trang quá dài trên thiết bị này. Vui lòng chọn tải theo từng Chương (Chương 1 → ${CATALOG_GROUPS.length}) hoặc bấm "In Catalog".`
      );
    } finally {
      setExportingKey(null);
    }
  };

  const chapterFilenameMap: Record<CatalogGroupId, string> = {
    POS_HOME: 'Catalog-QuynhTea-Chuong-1-Trang-Chu-Ban-Bep.png',
    MENU_ANALYTICS: 'Catalog-QuynhTea-Chuong-2-Thuc-Don-Kho-Bieu-Do.png',
    PAYMENT: 'Catalog-QuynhTea-Chuong-3-Hoa-Don-Tram-Thanh-Toan.png',
    DELIVERY: 'Catalog-QuynhTea-Chuong-4-Quan-Ly-Giao-Don.png',
    MOBILE_CUSTOMER: 'Catalog-QuynhTea-Chuong-5-Mobile-Khach-Hang.png',
  };

  const handleExportChapter = async (groupId: CatalogGroupId) => {
    if (exportingKey) return;
    if (activeGroupFilter !== 'ALL' && activeGroupFilter !== groupId) {
      setActiveGroupFilter('ALL');
      await new Promise((r) => window.setTimeout(r, 150));
    }
    const targetEl = groupRefs.current[groupId];
    await exportElementToPng(targetEl, `CH_${groupId}`, chapterFilenameMap[groupId]);
  };

  const handleExportAllChaptersSequentially = async () => {
    if (exportingKey) return;
    if (activeGroupFilter !== 'ALL') {
      setActiveGroupFilter('ALL');
      await new Promise((r) => window.setTimeout(r, 150));
    }
    setExportError(null);
    setExportingKey('ALL_CHAPTERS');
    try {
      for (const grp of CATALOG_GROUPS) {
        const el = groupRefs.current[grp.id];
        if (!el) continue;
        await waitForImagesReady(el);
        const rect = el.getBoundingClientRect();
        const safeScale = rect.height > 8500 ? 1 : rect.height > 4800 ? 1.35 : 1.75;
        const canvas = await html2canvas(el, {
          scale: safeScale,
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#020617',
          logging: false,
          onclone: sanitizeClonedStylesForHtml2Canvas,
        });
        const dataUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = chapterFilenameMap[grp.id];
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        await new Promise((r) => window.setTimeout(r, 300));
      }
    } catch (err) {
      console.error('Sequential Chapter PNG Export Error:', err);
      setExportError('Có lỗi xảy ra khi tải tự động từng chương. Vui lòng thử bấm tải lẻ từng Chương.');
    } finally {
      setExportingKey(null);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const renderTabCard = (item: CatalogTabItem) => {
    return (
      <div
        key={item.id}
        style={{
          backgroundColor: '#0a1222',
          border: '1px solid #1e293b',
          borderTop: `3px solid ${item.accentHex}`,
          borderRadius: '14px',
          padding: '18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
          boxShadow: '0 10px 24px rgba(0, 0, 0, 0.35)',
        }}
      >
        {/* Card Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: '10px',
                  fontFamily: 'monospace',
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: '6px',
                  backgroundColor: 'rgba(15, 23, 42, 0.95)',
                  border: `1px solid ${item.accentHex}`,
                  color: item.accentHex,
                  letterSpacing: '0.04em',
                }}
              >
                TAB {item.order} · {item.tabPath}
              </span>
            </div>
            <h4
              style={{
                margin: '4px 0 0 0',
                fontSize: '15px',
                fontWeight: 800,
                color: '#ffffff',
                lineHeight: 1.3,
              }}
            >
              {item.title}
            </h4>
            <p
              style={{
                margin: 0,
                fontSize: '11.5px',
                color: '#94a3b8',
                lineHeight: 1.4,
              }}
            >
              {item.subtitle}
            </p>
          </div>
        </div>

        {/* Real Proof Screenshot Container */}
        <div
          onClick={() => openPreview(item)}
          title="Nhấn để mở & phóng to xem chi tiết ảnh thực tế"
          style={{
            position: 'relative',
            backgroundColor: '#020617',
            border: '1px solid #1e293b',
            borderRadius: '10px',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: item.isPortrait ? '10px' : '4px',
            height: item.groupId === 'MOBILE_CUSTOMER' ? '360px' : '275px',
            cursor: 'zoom-in',
          }}
        >
          <img
            src={item.imageSrc}
            alt={item.title}
            style={{
              width: item.isPortrait ? 'auto' : '100%',
              height: '100%',
              maxWidth: '100%',
              objectFit: 'contain',
              objectPosition: 'center',
              display: 'block',
            }}
          />
          <div
            style={{
              position: 'absolute',
              right: '8px',
              bottom: '8px',
              backgroundColor: 'rgba(2, 6, 23, 0.88)',
              border: '1px solid rgba(34, 211, 238, 0.55)',
              color: '#e2e8f0',
              fontSize: '10px',
              fontWeight: 700,
              padding: '3px 9px',
              borderRadius: '6px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <ZoomIn style={{ width: '11px', height: '11px', color: '#22d3ee' }} />
            <span>Nhấn để phóng to</span>
          </div>
        </div>

        {/* Functions & Utilities Details */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr',
            gap: '10px',
          }}
        >
          {/* Functions Box */}
          <div
            style={{
              backgroundColor: '#060d1b',
              border: '1px solid #1e293b',
              borderRadius: '10px',
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div
              style={{
                fontSize: '10px',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: item.accentHex,
              }}
            >
              Chức năng chính của Tab
            </div>
            {item.functions.map((fn, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '7px',
                  fontSize: '11.5px',
                  color: '#cbd5e1',
                  lineHeight: 1.45,
                }}
              >
                <CheckCircle2
                  style={{
                    width: '13px',
                    height: '13px',
                    color: '#34d399',
                    flexShrink: 0,
                    marginTop: '3px',
                  }}
                />
                <span>{fn}</span>
              </div>
            ))}
          </div>

          {/* Utilities Box */}
          <div
            style={{
              backgroundColor: 'rgba(8, 47, 73, 0.25)',
              border: '1px solid rgba(14, 116, 144, 0.4)',
              borderRadius: '10px',
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div
              style={{
                fontSize: '10px',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: '#fbbf24',
              }}
            >
              Tiện ích &amp; Hiệu quả vận hành
            </div>
            {item.utilities.map((ut, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '7px',
                  fontSize: '11.5px',
                  color: '#e2e8f0',
                  lineHeight: 1.45,
                }}
              >
                <Sparkles
                  style={{
                    width: '13px',
                    height: '13px',
                    color: '#fbbf24',
                    flexShrink: 0,
                    marginTop: '3px',
                  }}
                />
                <span>{ut}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const catalogContent = (
    <div
      ref={fullCatalogRef}
      style={{
        backgroundColor: '#020617',
        color: '#f8fafc',
        borderRadius: '18px',
        border: '1px solid rgba(6, 182, 212, 0.35)',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.75)',
        overflow: 'hidden',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        padding: '32px',
        maxWidth: '1220px',
        minWidth: '880px',
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '28px',
      }}
    >
      {/* 1. Cover Header */}
      <div
        style={{
          position: 'relative',
          borderRadius: '16px',
          background: 'linear-gradient(135deg, #040b18 0%, #0a1f3d 55%, #040b18 100%)',
          border: '1.5px solid rgba(34, 211, 238, 0.45)',
          padding: '28px 32px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '24px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '5px 14px',
              borderRadius: '999px',
              backgroundColor: 'rgba(6, 182, 212, 0.16)',
              border: '1px solid rgba(34, 211, 238, 0.35)',
              color: '#67e8f9',
              fontSize: '11px',
              fontWeight: 800,
              letterSpacing: '0.07em',
              textTransform: 'uppercase',
              width: 'fit-content',
            }}
          >
            <Sparkles style={{ width: '14px', height: '14px', color: '#22d3ee' }} />
            <span>CATALOG TÍNH NĂNG TOÀN DIỆN THEO TỪNG TAB · QUỲNH TEA</span>
          </div>

          <h1
            style={{
              fontSize: '28px',
              fontWeight: 900,
              color: '#ffffff',
              letterSpacing: '-0.02em',
              textTransform: 'uppercase',
              margin: 0,
            }}
          >
            QUỲNH TEA <span style={{ color: '#22d3ee' }}>BISTRO, TEA &amp; CAFE V2.1</span>
          </h1>

          <p
            style={{
              fontSize: '13px',
              color: '#cbd5e1',
              maxWidth: '720px',
              lineHeight: 1.55,
              margin: 0,
            }}
          >
            Tài liệu giới thiệu hệ thống Quản lý Nhà hàng, Trà &amp; Cafe QUỲNH TEA: Sơ đồ bàn phân công nhân viên,
            điều phối Quầy Bar &amp; Bếp (POS/KDS), cảnh báo đơn &amp; gọi phục vụ bằng giọng đọc âm thanh, Thực đơn &amp; Kho nguyên liệu,
            Biểu đồ bán chạy, Hóa đơn VietQR kèm chi tiết topping, Quản lý giao đơn bản đồ và Mobile Khách hàng quét QR chọn bàn, chọn món.
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px 22px',
            borderRadius: '14px',
            backgroundColor: '#0b1426',
            border: '1px solid rgba(34, 211, 238, 0.4)',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              fontSize: '24px',
              fontWeight: 900,
              color: '#22d3ee',
              fontFamily: 'monospace',
              lineHeight: 1,
            }}
          >
            {CATALOG_ITEMS.length} TAB
          </div>
          <div
            style={{
              fontSize: '10px',
              fontWeight: 800,
              color: '#e2e8f0',
              textTransform: 'uppercase',
              marginTop: '6px',
            }}
          >
            ẢNH THỰC TẾ 100%
          </div>
          <div
            style={{
              fontSize: '9px',
              fontFamily: 'monospace',
              color: '#94a3b8',
              marginTop: '3px',
            }}
          >
            QUỲNH TEA V2.1
          </div>
        </div>
      </div>

      {/* 2. Quick System Highlights Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
        {[
          {
            icon: <ChefHat style={{ width: '16px', height: '16px', color: '#22d3ee' }} />,
            label: 'SƠ ĐỒ BÀN & BẾP',
            value: 'POS / KDS Real-time',
            sub: 'Gán NV từng bàn, in QR',
            color: '#22d3ee',
          },
          {
            icon: <Volume2 style={{ width: '16px', height: '16px', color: '#fbbf24' }} />,
            label: 'CẢNH BÁO GIỌNG ĐỌC',
            value: 'Đơn Mới & Gọi NV',
            sub: 'Đọc tên NV & số bàn gọi',
            color: '#fbbf24',
          },
          {
            icon: <UtensilsCrossed style={{ width: '16px', height: '16px', color: '#34d399' }} />,
            label: 'THỰC ĐƠN & KHO',
            value: 'Tồn Kho Thông Minh',
            sub: 'Cảnh báo sắp hết & đồng bộ',
            color: '#34d399',
          },
          {
            icon: <BarChart3 style={{ width: '16px', height: '16px', color: '#a78bfa' }} />,
            label: 'BÁN CHẠY & HÓA ĐƠN',
            value: 'Top Món · Topping',
            sub: 'Giảm giá share · VietQR',
            color: '#a78bfa',
          },
          {
            icon: <Truck style={{ width: '16px', height: '16px', color: '#38bdf8' }} />,
            label: 'GIAO ĐƠN BẢN ĐỒ',
            value: 'Lộ Trình Chi Tiết',
            sub: 'Đo km, thời gian & thu QR',
            color: '#38bdf8',
          },
          {
            icon: <Smartphone style={{ width: '16px', height: '16px', color: '#2dd4bf' }} />,
            label: 'MOBILE KHÁCH HÀNG',
            value: 'Quét QR & Tự Chọn Món',
            sub: 'Nhận diện bàn · Gọi NV bàn',
            color: '#2dd4bf',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            style={{
              padding: '12px 14px',
              borderRadius: '12px',
              backgroundColor: '#0b1324',
              border: '1px solid #1e293b',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              {kpi.icon}
              <span
                style={{
                  fontSize: '9.5px',
                  fontWeight: 800,
                  color: kpi.color,
                  letterSpacing: '0.04em',
                }}
              >
                {kpi.label}
              </span>
            </div>
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#ffffff' }}>{kpi.value}</div>
            <div style={{ fontSize: '10.5px', color: '#94a3b8' }}>{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* 3. Groups & Detailed Tab Cards with Actual Proof Screenshots */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
        {visibleGroups.map((group) => {
          const groupItems = CATALOG_ITEMS.filter((item) => item.groupId === group.id);
          return (
            <div
              key={group.id}
              ref={(el) => {
                groupRefs.current[group.id] = el;
              }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                backgroundColor: '#040a16',
                border: '1px solid #1e293b',
                borderRadius: '16px',
                padding: '20px',
              }}
            >
              {/* Section Banner with Branded Chapter Stamp for Standalone Chapter PNG Exports */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  borderBottom: '1px solid #1e293b',
                  paddingBottom: '12px',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 900,
                        fontFamily: 'monospace',
                        padding: '2px 9px',
                        borderRadius: '999px',
                        backgroundColor: 'rgba(15, 23, 42, 0.9)',
                        border: `1px solid ${group.accentHex}`,
                        color: group.accentHex,
                      }}
                    >
                      {group.code} · {groupItems.length} TAB
                    </span>
                    <span
                      style={{
                        fontSize: '10px',
                        fontFamily: 'monospace',
                        fontWeight: 700,
                        color: '#64748b',
                      }}
                    >
                      QUỲNH TEA · BISTRO, TEA &amp; CAFE V2.1
                    </span>
                  </div>
                  <h2
                    style={{
                      margin: '4px 0 0 0',
                      fontSize: '17px',
                      fontWeight: 900,
                      color: '#ffffff',
                      textTransform: 'uppercase',
                    }}
                  >
                    {group.title}
                  </h2>
                  <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>
                    {group.description}
                  </p>
                </div>
              </div>

              {/* 2-column grid of Tab Cards (or 1-column if chapter only has 1 item) */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    groupItems.length === 1 ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))',
                  gap: '18px',
                }}
              >
                {groupItems.map((item) => renderTabCard(item))}
              </div>
            </div>
          );
        })}
      </div>

      {/* 4. Security & Footer Strip */}
      <div
        style={{
          borderTop: '1px solid #1e293b',
          paddingTop: '16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          fontSize: '11px',
          color: '#94a3b8',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Lock style={{ width: '14px', height: '14px', color: '#34d399' }} />
          <span>
            <strong style={{ color: '#ffffff' }}>QUỲNH TEA · BISTRO, TEA &amp; CAFE V2.1</strong> · Đồng bộ Cloud thời gian thực · Tích hợp Menu QR, POS/KDS, Kho, Giao Đơn &amp; HC-NS.
          </span>
        </div>
        <div style={{ fontFamily: 'monospace', color: '#22d3ee', fontWeight: 700 }}>
          WEB APP PWA · DESKTOP &amp; MOBILE READY
        </div>
      </div>
    </div>
  );

  const encodedUrl = encodeURIComponent(promoUrl);
  const encodedText = encodeURIComponent(shareText);

  const toolbarControls = (
    <div className="space-y-3 bg-white dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-lg">
      {/* Row 1: Filter Chapters + Full/Print Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveGroupFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeGroupFilter === 'ALL'
                ? 'bg-cyan-600 text-white shadow'
                : 'bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Tất Cả ({CATALOG_ITEMS.length} Tab)</span>
          </button>

          {CATALOG_GROUPS.map((g, idx) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setActiveGroupFilter(g.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeGroupFilter === g.id
                  ? 'bg-slate-100 dark:bg-slate-800 border border-cyan-500/60 text-sky-700 dark:text-cyan-300 shadow'
                  : 'bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Chương {idx + 1} ({g.code})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportElementToPng(
                activeGroupFilter === 'ALL'
                  ? fullCatalogRef.current
                  : groupRefs.current[activeGroupFilter] || fullCatalogRef.current,
                'MAIN',
                activeGroupFilter === 'ALL'
                  ? `Catalog-QuynhTea-${CATALOG_ITEMS.length}-Tabs.png`
                  : chapterFilenameMap[activeGroupFilter]
              )
            }
            disabled={Boolean(exportingKey)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 shadow-lg shadow-cyan-950/40"
          >
            {exportingKey === 'MAIN' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang tạo PNG...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>
                  {activeGroupFilter === 'ALL'
                    ? `Tải PNG Toàn Bộ (${CATALOG_ITEMS.length} Tab)`
                    : `Tải PNG ${activeGroupFilter}`}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
            <span>In Catalog</span>
          </button>

          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              title="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Direct Chapter-by-Chapter PNG Download Buttons */}
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
          <Layers className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Tải File PNG Chia Theo Từng Chương:</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CATALOG_GROUPS.map((g, idx) => {
            const count = CATALOG_ITEMS.filter((item) => item.groupId === g.id).length;
            const key = `CH_${g.id}`;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => handleExportChapter(g.id)}
                disabled={Boolean(exportingKey)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700/80 hover:border-cyan-500/50 text-slate-800 dark:text-slate-200 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                title={`Tải PNG riêng ${g.code}: ${g.title}`}
              >
                {exportingKey === key ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600 dark:text-cyan-400" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                )}
                <span>
                  Chương {idx + 1} ({count} Tab)
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={handleExportAllChaptersSequentially}
            disabled={Boolean(exportingKey)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            {exportingKey === 'ALL_CHAPTERS' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Đang tải {CATALOG_GROUPS.length} chương...</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>
                  Tải Cả {CATALOG_GROUPS.length} Chương ({CATALOG_GROUPS.length} PNG)
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Row 3: Promotional Link & Social Media Sharing Bar */}
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Public Promo URL + Copy */}
        <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-cyan-300 shrink-0">
            <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
            <span>Link Quảng Bá Công Khai:</span>
          </div>
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 min-w-0 flex-1 max-w-md">
            <input
              type="text"
              readOnly
              value={promoUrl}
              onClick={(e) => (e.target as HTMLInputElement).select()}
              className="bg-transparent text-[11px] font-mono text-sky-700 dark:text-cyan-300 w-full outline-none truncate"
              aria-label="Đường link quảng bá ứng dụng không cần đăng nhập"
            />
            <button
              type="button"
              onClick={handleCopyPromoLink}
              className={`shrink-0 flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                copiedLink
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
              }`}
            >
              {copiedLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copiedLink ? 'Đã chép' : 'Sao chép'}</span>
            </button>
          </div>
          {!isPublicView && (
            <a
              href={promoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-semibold transition-colors"
              title="Mở thử đường link xem công khai không cần đăng nhập"
            >
              <ExternalLink className="w-3 h-3 text-sky-600 dark:text-cyan-400" />
              <span>Xem thử link công khai</span>
            </a>
          )}
        </div>

        {/* Social Media Share Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mr-1">
            <Share2 className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
            <span>Chia sẻ:</span>
          </span>

          <a
            href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1877F2]/20 hover:bg-[#1877F2]/35 border border-[#1877F2]/50 text-blue-700 dark:text-blue-300 text-[11px] font-bold transition-colors"
          >
            <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
              <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95c5.05-.5 9-4.76 9-9.95z" />
            </svg>
            <span>Facebook</span>
          </a>

          <a
            href={`https://zalo.me/share?url=${encodedUrl}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              handleCopyPromoLink();
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-sky-700 dark:text-sky-300 text-[11px] font-bold transition-colors"
          >
            <span className="font-black text-[10px] px-1 rounded bg-sky-500 text-white leading-tight">Z</span>
            <span>Zalo</span>
          </a>

          <a
            href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0A66C2]/20 hover:bg-[#0A66C2]/35 border border-[#0A66C2]/50 text-sky-800 dark:text-sky-200 text-[11px] font-bold transition-colors"
          >
            <span className="font-black text-[10px] px-1 rounded bg-[#0A66C2] text-slate-900 dark:text-white leading-tight">in</span>
            <span>LinkedIn</span>
          </a>

          <a
            href={`https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-slate-600 text-slate-900 dark:text-slate-100 text-[11px] font-bold transition-colors"
          >
            <span className="font-black text-[11px]">𝕏</span>
            <span>X / Twitter</span>
          </a>

          <a
            href={`https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-sky-800 dark:text-cyan-200 text-[11px] font-bold transition-colors"
          >
            <span>Telegram</span>
          </a>
        </div>
      </div>
    </div>
  );

  const previewModal = previewItem ? (
    <div
      className="fixed inset-0 z-[150] bg-black/92 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={() => setPreviewItem(null)}
    >
      <div
        className="w-full max-w-[96vw] h-[92dvh] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header & Interactive Zoom Controls */}
        <div className="px-3 sm:px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-mono font-bold text-sky-600 dark:text-cyan-400 truncate">
              TAB {previewItem.order} · {previewItem.tabPath}
            </div>
            <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
              {previewItem.title}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Prev / Next Tab Screenshot */}
            <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => navigatePreview(-1)}
                className="p-1.5 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                title="Ảnh tab trước (Phím mũi tên trái)"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-1.5 text-[11px] font-mono text-slate-600 dark:text-slate-400 select-none">
                {previewItem.order}/{CATALOG_ITEMS.length}
              </span>
              <button
                type="button"
                onClick={() => navigatePreview(1)}
                className="p-1.5 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                title="Ảnh tab tiếp theo (Phím mũi tên phải)"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Zoom Controls */}
            <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                disabled={zoomScale <= 0.5}
                className="p-1.5 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white disabled:opacity-40 cursor-pointer"
                title="Thu nhỏ (-)"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <span className="px-2 text-xs font-mono font-bold text-sky-700 dark:text-cyan-300 min-w-[52px] text-center select-none">
                {Math.round(zoomScale * 100)}%
              </span>

              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.min(4, Number((z + 0.25).toFixed(2))))}
                disabled={zoomScale >= 4}
                className="p-1.5 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white disabled:opacity-40 cursor-pointer"
                title="Phóng to (+)"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setZoomScale(zoomScale >= 2 ? 1 : 2)}
                className="px-2 py-1 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-[11px] font-bold text-amber-700 dark:text-amber-300 cursor-pointer border-l border-slate-200 dark:border-slate-800 ml-0.5"
                title="Chuyển nhanh 100% / 200%"
              >
                {zoomScale >= 2 ? 'Vừa khung' : 'Zoom 200%'}
              </button>

              {zoomScale !== 1 && (
                <button
                  type="button"
                  onClick={() => setZoomScale(1)}
                  className="p-1.5 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  title="Đặt lại 100%"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <a
              href={previewItem.imageSrc}
              download={`QuynhTea-Tab-${previewItem.order}-${previewItem.id}.png`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold"
              title="Tải ảnh màn hình gốc"
            >
              <Download className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
              <span className="hidden sm:inline">Tải ảnh</span>
            </a>

            <button
              type="button"
              onClick={() => setPreviewItem(null)}
              className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-600/80 text-slate-700 dark:text-slate-300 hover:text-white cursor-pointer transition-colors"
              title="Đóng (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Interactive Zoom & Drag-to-Pan Viewport */}
        <div
          ref={previewViewportRef}
          onWheel={(e) => {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.2 : -0.2;
            setZoomScale((z) => Math.min(4, Math.max(0.5, Number((z + delta).toFixed(2)))));
          }}
          onMouseDown={(e) => {
            if (zoomScale <= 1 || !previewViewportRef.current) return;
            dragPanRef.current = {
              isDown: true,
              hasDragged: false,
              startX: e.pageX - previewViewportRef.current.offsetLeft,
              startY: e.pageY - previewViewportRef.current.offsetTop,
              scrollLeft: previewViewportRef.current.scrollLeft,
              scrollTop: previewViewportRef.current.scrollTop,
            };
            setIsDraggingPan(true);
          }}
          onMouseMove={(e) => {
            if (!dragPanRef.current.isDown || !previewViewportRef.current) return;
            const x = e.pageX - previewViewportRef.current.offsetLeft;
            const y = e.pageY - previewViewportRef.current.offsetTop;
            const dx = x - dragPanRef.current.startX;
            const dy = y - dragPanRef.current.startY;
            if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
              dragPanRef.current.hasDragged = true;
            }
            previewViewportRef.current.scrollLeft = dragPanRef.current.scrollLeft - dx;
            previewViewportRef.current.scrollTop = dragPanRef.current.scrollTop - dy;
          }}
          onMouseUp={() => {
            dragPanRef.current.isDown = false;
            setIsDraggingPan(false);
          }}
          onMouseLeave={() => {
            dragPanRef.current.isDown = false;
            setIsDraggingPan(false);
          }}
          className={`flex-1 bg-slate-50 dark:bg-slate-950 p-3 sm:p-5 overflow-auto custom-scrollbar flex ${
            zoomScale > 1 ? 'items-start justify-start' : 'items-center justify-center'
          } ${
            zoomScale > 1
              ? isDraggingPan
                ? 'cursor-grabbing'
                : 'cursor-grab'
              : 'cursor-zoom-in'
          }`}
        >
          <img
            src={previewItem.imageSrc}
            alt={previewItem.title}
            draggable={false}
            onClick={() => {
              if (dragPanRef.current.hasDragged) {
                dragPanRef.current.hasDragged = false;
                return;
              }
              setZoomScale((z) => (z > 1 ? 1 : 2.2));
            }}
            style={
              zoomScale <= 1
                ? {
                    maxWidth: `${zoomScale * 100}%`,
                    maxHeight: `${zoomScale * 100}%`,
                    objectFit: 'contain',
                  }
                : previewItem.isPortrait
                ? {
                    height: `${zoomScale * 100}%`,
                    width: 'auto',
                    maxWidth: 'none',
                    maxHeight: 'none',
                  }
                : {
                    width: `${zoomScale * 100}%`,
                    maxWidth: 'none',
                    height: 'auto',
                  }
            }
            className="rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xl select-none transition-all duration-150"
          />
        </div>

        {/* Modal Footer Hint */}
        <div className="px-4 py-1.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400 shrink-0">
          <span>
            Mẹo: Nhấn trực tiếp vào ảnh để phóng to 220% · Cuộn chuột để tăng/giảm mức zoom (50% – 400%) · Kéo giữ chuột để di chuyển xem chi tiết.
          </span>
          <span className="font-mono text-sky-600 dark:text-cyan-400">
            Phím tắt: ← / → đổi ảnh · + / - thu phóng · Esc đóng
          </span>
        </div>
      </div>
    </div>
  ) : null;

  if (isModal) {
    return (
      <div
        className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
        onClick={(e) => {
          if (e.target === e.currentTarget && onClose) onClose();
        }}
      >
        <div className="relative w-full max-w-7xl max-h-[92dvh] overflow-y-auto custom-scrollbar space-y-4">
          <div className="sticky top-0 z-20">{toolbarControls}</div>
          {exportError && (
            <div className="px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-500/40 text-rose-800 dark:text-rose-200 text-xs">
              {exportError}
            </div>
          )}
          <div className="overflow-x-auto pb-4">{catalogContent}</div>
        </div>
        {previewModal}
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-[1320px] mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-sky-600 dark:text-cyan-400 shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wide flex flex-wrap items-center gap-2">
              <span>Catalog QUỲNH TEA Theo Từng Tab ({CATALOG_ITEMS.length} Tab)</span>
              {isPublicView && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                  CHẾ ĐỘ XEM CÔNG KHAI
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Trình bày chi tiết chức năng, tiện ích từng tab QUỲNH TEA kèm {CATALOG_ITEMS.length} ảnh chụp màn hình thực tế — hỗ trợ chia sẻ &amp; tải PNG theo từng chương.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
            <span>Desktop &amp; Mobile App</span>
            <span className="text-slate-700">|</span>
            <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>QUỲNH TEA V2.1</span>
          </div>
          {isPublicView && onBackToLogin && (
            <button
              type="button"
              onClick={onBackToLogin}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-sans text-xs font-bold transition-colors cursor-pointer shadow"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Đăng Nhập Hệ Thống</span>
            </button>
          )}
        </div>
      </div>

      {toolbarControls}

      {exportError && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-500/40 text-rose-800 dark:text-rose-200 text-xs">
          {exportError}
        </div>
      )}

      <div className="overflow-x-auto pb-4">{catalogContent}</div>
      {previewModal}
    </div>
  );
};
