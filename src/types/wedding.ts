export type WeddingThemeId =
  | 'classic-crimson'
  | 'ivory-minimal'
  | 'sage-garden'
  | 'midnight-gold';

export interface ThemeMeta {
  id: WeddingThemeId;
  name: string;
  subtitle: string;
  primary: string;
  accent: string;
  bg: string;
}

export interface WeddingEvent {
  id: string;
  title: string;
  dateTime: string;
  venueName: string;
  address: string;
  mapUrl: string;
}

export interface LoveMilestone {
  id: string;
  date: string;
  title: string;
  description: string;
}

export interface BankAccount {
  roleLabel: string;
  bankBin: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export interface GuestWish {
  id: string;
  name: string;
  message: string;
  createdAt: string;
}

export interface RsvpEntry {
  id: string;
  name: string;
  phone: string;
  side: 'nha-trai' | 'nha-gai' | 'ban-chung';
  attending: 'yes' | 'no';
  guestsCount: number;
  note: string;
  createdAt: string;
}

export const SIDE_LABELS: Record<RsvpEntry['side'], string> = {
  'nha-trai': 'Khách Nhà Trai',
  'nha-gai': 'Khách Nhà Gái',
  'ban-chung': 'Bạn chung',
};

export interface WeddingConfig {
  slug: string;
  theme: WeddingThemeId;
  showEnvelopeGate: boolean;
  showFallingPetals: boolean;
  musicEnabled: boolean;
  musicUrl: string;
  webhookUrl: string;
  groomName: string;
  brideName: string;
  groomFather: string;
  groomMother: string;
  groomAddress: string;
  brideFather: string;
  brideMother: string;
  brideAddress: string;
  weddingDateIso: string; // e.g. 2027-02-14T11:30
  lunarDateText: string;
  heroGreeting: string;
  heroQuote: string;
  heroImage: string;
  galleryImages: string[];
  events: WeddingEvent[];
  story: LoveMilestone[];
  banks: {
    groom: BankAccount;
    bride: BankAccount;
  };
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'classic-crimson',
    name: 'Đỏ Son Cổ Điển',
    subtitle: 'Truyền thống Việt Nam sang trọng',
    primary: '#991b1b',
    accent: '#d97706',
    bg: '#fffaf5',
  },
  {
    id: 'ivory-minimal',
    name: 'Lụa Ngà Tối Giản',
    subtitle: 'Editorial thanh lịch, hiện đại',
    primary: '#3f362e',
    accent: '#b48a5a',
    bg: '#faf7f2',
  },
  {
    id: 'sage-garden',
    name: 'Vườn Hoa Sage',
    subtitle: 'Tươi mát, nhẹ nhàng ngoài trời',
    primary: '#2d5a43',
    accent: '#c08b5c',
    bg: '#f5f8f5',
  },
  {
    id: 'midnight-gold',
    name: 'Dạ Tiệc Ánh Vàng',
    subtitle: 'Tiệc tối sang trọng, đẳng cấp',
    primary: '#d4af37',
    accent: '#f3d98b',
    bg: '#111622',
  },
];

export const VIETNAM_BANKS: { bin: string; name: string; short: string }[] = [
  { bin: '970436', name: 'Vietcombank (VCB)', short: 'VCB' },
  { bin: '970407', name: 'Techcombank (TCB)', short: 'TCB' },
  { bin: '970422', name: 'MB Bank (MB)', short: 'MB' },
  { bin: '970418', name: 'BIDV', short: 'BIDV' },
  { bin: '970415', name: 'VietinBank (CTG)', short: 'CTG' },
  { bin: '970416', name: 'ACB', short: 'ACB' },
  { bin: '970432', name: 'VPBank', short: 'VPB' },
  { bin: '970423', name: 'TPBank', short: 'TPB' },
  { bin: '970441', name: 'VIB', short: 'VIB' },
  { bin: '970403', name: 'Sacombank', short: 'STB' },
  { bin: '970426', name: 'MSB', short: 'MSB' },
  { bin: '970443', name: 'SHB', short: 'SHB' },
];

export const DEFAULT_WEDDING_CONFIG: WeddingConfig = {
  slug: 'minh-duc-khanh-linh-2027',
  theme: 'classic-crimson',
  showEnvelopeGate: true,
  showFallingPetals: true,
  musicEnabled: false,
  musicUrl: '',
  webhookUrl: '',
  groomName: 'Minh Đức',
  brideName: 'Khánh Linh',
  groomFather: 'Ông Nguyễn Văn Hùng',
  groomMother: 'Bà Trần Thị Lan',
  groomAddress: 'Số 28 Phố Huế, Hai Bà Trưng, Hà Nội',
  brideFather: 'Ông Phạm Quốc Tuấn',
  brideMother: 'Bà Lê Thu Hương',
  brideAddress: 'Số 102 Lê Lợi, Ngô Quyền, Hải Phòng',
  weddingDateIso: '2027-02-14T11:30',
  lunarDateText: 'Nhằm ngày 09 tháng Giêng năm Đinh Mùi',
  heroGreeting: 'Trân trọng kính mời Quý khách tới dự bữa tiệc chung vui cùng hai gia đình chúng tôi',
  heroQuote:
    '“Trăm năm tình viên mãn — Bạc đầu nghĩa phu thê. Sự hiện diện của Quý vị là niềm vinh hạnh lớn nhất của gia đình chúng tôi.”',
  heroImage:
    'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=80',
  galleryImages: [
    'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=900&q=80',
  ],
  events: [
    {
      id: 'ev-1',
      title: 'Lễ Vu Quy (Nhà Gái)',
      dateTime: '08:30 • Chủ Nhật, 14/02/2027',
      venueName: 'Tư gia Nhà Gái',
      address: 'Số 102 Lê Lợi, Ngô Quyền, Hải Phòng',
      mapUrl: 'https://maps.google.com/?q=Hai+Phong',
    },
    {
      id: 'ev-2',
      title: 'Lễ Thành Hôn & Tiệc Cưới',
      dateTime: '11:30 • Chủ Nhật, 14/02/2027',
      venueName: 'Trung tâm Tiệc cưới Trống Đồng Palace',
      address: '40 Hàng Cót, Hoàn Kiếm, Hà Nội',
      mapUrl: 'https://maps.google.com/?q=40+Hang+Cot+Hoan+Kiem+Ha+Noi',
    },
  ],
  story: [
    {
      id: 'st-1',
      date: 'Tháng 09/2023',
      title: 'Lần đầu gặp gỡ',
      description: 'Một buổi chiều mưa Hà Nội tại hội thảo công nghệ đã vô tình đưa hai đứa ngồi cạnh nhau.',
    },
    {
      id: 'st-2',
      date: 'Tháng 05/2025',
      title: 'Chuyến đi Đà Lạt đầu tiên',
      description: 'Cùng nhau đón bình minh trên đồi chè Cầu Đất và nhận ra đây chính là người mình tìm kiếm.',
    },
    {
      id: 'st-3',
      date: 'Tháng 10/2026',
      title: 'Lời cầu hôn dưới ánh nến',
      description: 'Sau hơn 3 năm đồng hành, chúng mình quyết định về chung một nhà và viết tiếp chặng đường mới.',
    },
  ],
  banks: {
    groom: {
      roleLabel: 'Mừng Cưới Chú Rể',
      bankBin: '970436',
      bankName: 'Vietcombank (VCB)',
      accountNumber: '0011001234567',
      accountHolder: 'NGUYEN MINH DUC',
    },
    bride: {
      roleLabel: 'Mừng Cưới Cô Dâu',
      bankBin: '970407',
      bankName: 'Techcombank (TCB)',
      accountNumber: '190368889999',
      accountHolder: 'PHAM KHANH LINH',
    },
  },
};

export const DEFAULT_WISHES: GuestWish[] = [
  {
    id: 'w-1',
    name: 'Hoàng Anh Tuấn',
    message: 'Chúc hai bạn trăm năm hạnh phúc, sớm đón tin vui nhé!',
    createdAt: '2026-12-20T10:00:00+07:00',
  },
  {
    id: 'w-2',
    name: 'Nhóm bạn Đại học',
    message: 'Chúc Minh Đức & Khánh Linh mãi luôn ngọt ngào như ngày đầu!',
    createdAt: '2026-12-22T19:30:00+07:00',
  },
];
