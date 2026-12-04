import { UserAccount, StaffRecord, HRAnnouncement } from '../types';

export const INITIAL_USERS: UserAccount[] = [
  { username: 'quynhtea', password: 'New123@', fullName: 'Ban Quản Lý QUỲNH TEA', role: 'admin', employeeId: 'QT001', department: 'ADMIN' },
  { username: 'admin', password: '123', fullName: 'Quản Trị Viên Hệ Thống', role: 'admin', employeeId: 'QT002', department: 'ADMIN' },
  { username: 'quanlybar', password: '123', fullName: 'Trưởng Quầy Bar & Bếp', role: 'store_manager', employeeId: 'QL001', department: 'Quầy Bar & Pha Chế' },
  { username: 'hr', password: '123', fullName: 'Hành Chính Nhân Sự', role: 'hr', employeeId: 'HR001', department: 'HC & NS' },
  { username: 'NV001', password: '123', fullName: 'Nguyễn Văn Quân', role: 'staff', employeeId: 'NV001', department: 'Quầy Bar & Pha Chế' },
  { username: 'QRCODE', password: '123', fullName: 'Trạm QR Chấm Công', role: 'qrcode', employeeId: 'QRCODE', department: 'ALL' },
  { username: 'THANHTOAN', password: '123', fullName: 'Trạm Thanh Toán & Hóa Đơn QR', role: 'payment_kiosk', employeeId: 'THANHTOAN', department: 'ALL' },
  { username: 'AN NINH', password: '123', fullName: 'Bảo Vệ / Kiểm Soát Ca', role: 'security', employeeId: 'ANNINH', department: 'An Ninh' },
  { username: 'GIAO ĐƠN', password: '123', fullName: 'Nhân Viên Giao Đơn', role: 'delivery', employeeId: 'GIAODON', department: 'Giao Đơn' },
];

export const INITIAL_STAFF: StaffRecord[] = [
  { id: 1, fullName: 'NGUYỄN VĂN QUÂN', employeeId: 'NV001', position: 'Barista Trưởng & Pha Chế', dateJoined: '12/03/2021', dob: '15/08/1994', hometown: 'Bắc Ninh', phone: '0987123456', attendance: 'Đúng giờ', shift: 'DAY', department: 'Quầy Bar & Pha Chế', workUnit: 'Quầy Bar & Tea' },
  { id: 2, fullName: 'TRẦN THỊ HƯƠNG', employeeId: 'NV002', position: 'Tổ Trưởng Phục Vụ & Thu Ngân', dateJoined: '05/06/2022', dob: '22/11/1996', hometown: 'Hà Nội', phone: '0976234567', attendance: 'Đúng giờ', shift: 'DAY', department: 'Phục Vụ & Thu Ngân', workUnit: 'Phục Vụ Bàn' },
  { id: 3, fullName: 'VŨ THỊ MAI', employeeId: 'NV007', position: 'Chuyên Viên Nhân Sự (HC-NS)', dateJoined: '01/08/2021', dob: '25/12/1995', hometown: 'Hà Nam', phone: '0966889900', attendance: 'Đúng giờ', shift: 'DAY', department: 'HC & NS', workUnit: 'HC-NS' },
];

export const INITIAL_ANNOUNCEMENTS: HRAnnouncement[] = [
  {
    id: 1,
    title: 'Lịch vận hành Menu mới & Ca phục vụ Nhà hàng - Trà - Cafe',
    title_ko: '신규 메뉴 운영 및 레스토랑·티·카페 근무 안내',
    content: 'Các bộ phận Quầy Bar, Bếp và Phục vụ cập nhật trạng thái món hết hàng trên Menu chọn món và thực hiện chấm công QR đầy đủ mỗi ca.',
    content_ko: '바·주방·홀 직원은 고객 주문 메뉴의 품절 상태를 수시로 확인하고 매 교대 시 QR 출퇴근을 정확히 기록하시기 바랍니다.',
    date: new Date().toLocaleDateString('vi-VN'),
    priority: 'URGENT',
    recipientType: 'DEPARTMENT',
    recipients: ['ALL'],
    allowResend: true,
    sender: 'Ban Quản Lý & HC-NS',
  },
];
