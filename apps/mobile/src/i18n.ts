import { MarketCode } from './api';

export type Lang = 'ar' | 'en';

export const MARKETS: { code: MarketCode; label: string; currency: string; flag: string }[] = [
  { code: 'EG', label: 'Egypt', currency: 'EGP', flag: 'EG' },
  { code: 'AE', label: 'UAE', currency: 'AED', flag: 'AE' },
  { code: 'SA', label: 'Saudi', currency: 'SAR', flag: 'SA' },
  { code: 'GB', label: 'UK', currency: 'GBP', flag: 'GB' },
  { code: 'US', label: 'US', currency: 'USD', flag: 'US' },
];

export const T = {
  ar: {
    app: 'فوران',
    heroTitle: 'مدفوعات أذكى.\nتحكم كامل في فلوسك.',
    heroSub: 'بسّط تحويلاتك، نظّم مصاريفك، وادفع واستلم فلوسك في ثواني.',
    phone: 'رقم الموبايل',
    otp: 'كود التأكيد',
    sendCode: 'متابعة برقم الموبايل',
    verify: 'تأكيد والدخول',
    dev: 'كود التجربة: 000000',
    personal: 'شخصي',
    balance: 'الرصيد المتاح',
    add: 'إضافة رصيد',
    send: 'إرسال',
    request: 'طلب',
    link: 'رابط دفع',
    receive: 'استلام',
    more: 'المزيد',
    quickActions: 'إجراءات سريعة',
    transactions: 'العمليات',
    recent: 'آخر العمليات',
    home: 'الرئيسية',
    activity: 'النشاط',
    rewards: 'المكافآت',
    account: 'الإعدادات',
    none: 'لا توجد عمليات بعد',
    thisMonth: 'ملخص الشهر',
    moneyIn: 'الوارد',
    moneyOut: 'الصادر',
    all: 'الكل',
    incoming: 'الوارد',
    outgoing: 'الصادر',
    searchTransactions: 'ابحث في العمليات',
    transactionDetails: 'تفاصيل العملية',
    transactionId: 'رقم العملية',
    transactionType: 'نوع العملية',
    transactionDate: 'التاريخ والوقت',
    transactionNote: 'ملاحظة',
    recordedAmount: 'المبلغ المسجل',
    noNote: 'لا توجد ملاحظة',
    copyReceipt: 'نسخ التفاصيل',
    receiptCopy: 'نسخ الإيصال',
    profile: 'الملف الشخصي',
    security: 'الأمان',
    activeSessions: 'الجلسات النشطة',
    sessionHelp: 'راجع الأجهزة المسجل الدخول منها وأنهِ أي جلسة لا تعرفها.',
    signOutHelp: 'سيتم طلب التأكيد قبل إنهاء الجلسة.',
    appVersion: 'فوران • نسخة تجريبية',
    amount: 'المبلغ',
    recipient: 'رقم موبايل المستلم',
    sendTo: 'إرسال إلى',
    selectRecipient: 'اختر المستلم',
    note: 'ملاحظة (اختياري)',
    instantFree: 'تحويل فوري بدون رسوم',
    sendMoney: 'إرسال المبلغ',
    confirm: 'تأكيد التحويل',
    cancel: 'إلغاء',
    fee: 'الرسوم',
    free: 'مجاني',
    to: 'إلى',
    sent: 'تم الإرسال بنجاح',
    back: 'العودة للرئيسية',
    desc: 'الوصف',
    create: 'إنشاء الرابط',
    ready: 'رابط الدفع جاهز',
    copy: 'نسخ الرابط',
    copied: 'تم النسخ',
    share: 'مشاركة',
    linkNote: 'يمكن لأي شخص فتح رابط الدفع في المتصفح وتجربة الدفع (وسائل دفع تجريبية).',
    business: 'حساب تجاري',
    status: 'الحالة',
    currency: 'العملة',
    createMerchantAccount: 'إضافة محفظة بعملة أخرى',
    createBusiness: 'إنشاء نشاط تجاري',
    legalName: 'الاسم القانوني',
    displayName: 'اسم النشاط',
    registrationNumber: 'رقم التسجيل التجاري',
    submitKyb: 'إرسال بيانات التحقق',
    kyb: 'حالة التحقق',
    settlement: 'حالة التسوية',
    createMerchantLink: 'إنشاء رابط دفع تجاري',
    offerName: 'اسم العرض',
    createOffer: 'إنشاء عرض',
    campaignName: 'اسم الحملة',
    campaignBudget: 'ميزانية الحملة',
    createCampaign: 'إنشاء حملة نقاط',
    submitCampaignReview: 'إرسال للمراجعة',
    archiveCampaign: 'أرشفة الحملة',
    campaignAudit: 'سجل المراجعة',
    noCampaignAudit: 'لا يوجد سجل بعد',
    businessNote: 'رفع المستندات الفعلية والتسوية غير مفعلة بعد في هذه النسخة التجريبية.',
    analytics: 'تحليلات النشاط',
    last30days: 'آخر 30 يومًا',
    paymentLinks: 'روابط الدفع',
    paidPayments: 'مدفوعات مكتملة',
    conversion: 'معدل التحويل',
    language: 'اللغة',
    logout: 'تسجيل الخروج',
    sessions: 'الأجهزة والجلسات',
    currentDevice: 'هذا الجهاز',
    otherDevice: 'جلسة أخرى',
    revoke: 'إنهاء',
    logoutAll: 'تسجيل الخروج من كل الأجهزة',
    topup: 'إضافة رصيد تجريبي',
    instapay: 'إنستاباي',
    card: 'بطاقة بنكية',
    wallet: 'محفظة موبايل',
    prototype: 'نسخة تجريبية — لا توجد أموال حقيقية',
    mock: 'وسائل الشحن تجريبية فقط. لن يتم خصم أموال حقيقية.',
    kTopup: 'شحن رصيد',
    kLink: 'دفع عبر رابط',
    kSend: 'تحويل صادر',
    kReceive: 'تحويل وارد',
    network: 'تعذر الوصول للسيرفر. تأكد أن السيرفر يعمل والاتصال نشط.',
    invalidPhone: 'رقم الموبايل غير صحيح',
    invalidAmount: 'المبلغ غير صحيح',
    funds: 'الرصيد غير كافٍ',
    missing: 'المستلم غير مسجل',
    session: 'انتهت الجلسة، سجّل الدخول مرة أخرى',
    generic: 'حدث خطأ، حاول مرة أخرى',
    rateLimit: 'طلبات كثيرة. حاول لاحقًا',
    paymentDeclined: 'لم تتم عملية الدفع',
    serviceUnavailable: 'الخدمة غير متاحة حاليًا',
    invalidRequest: 'راجع البيانات وحاول مرة أخرى',
  },
  en: {
    app: 'Fawran',
    heroTitle: 'Smarter payments.\nBetter money management.',
    heroSub: 'Simplify payments, streamline expenses, and enjoy better control over your financial journey.',
    phone: 'Mobile number',
    otp: 'Verification code',
    sendCode: 'Continue with Phone',
    verify: 'Verify & Sign in',
    dev: 'Development OTP: 000000',
    personal: 'Personal',
    balance: 'Available balance',
    add: 'Add Money',
    send: 'Send',
    request: 'Request',
    link: 'Pay Link',
    receive: 'Receive',
    more: 'More',
    quickActions: 'Quick actions',
    transactions: 'Transactions',
    recent: 'Recent activity',
    home: 'Home',
    activity: 'Activity',
    rewards: 'Rewards',
    account: 'Settings',
    none: 'No transactions yet',
    thisMonth: 'This month',
    moneyIn: 'Money in',
    moneyOut: 'Money out',
    all: 'All',
    incoming: 'Incoming',
    outgoing: 'Outgoing',
    searchTransactions: 'Search transactions',
    transactionDetails: 'Transaction details',
    transactionId: 'Transaction ID',
    transactionType: 'Type',
    transactionDate: 'Date & time',
    transactionNote: 'Note',
    recordedAmount: 'Recorded amount',
    noNote: 'No note added',
    copyReceipt: 'Copy details',
    receiptCopy: 'Copy receipt',
    profile: 'Profile',
    security: 'Security',
    activeSessions: 'Active sessions',
    sessionHelp: 'Review devices signed in to your account and revoke any unrecognized session.',
    signOutHelp: 'You will be asked to confirm before ending a session.',
    appVersion: 'Fawran • Prototype',
    amount: 'Amount',
    recipient: 'Recipient mobile number',
    sendTo: 'Send to',
    selectRecipient: 'Select recipient',
    note: 'Note (optional)',
    instantFree: 'Instant transfer · Zero fees',
    sendMoney: 'Send Money',
    confirm: 'Confirm transfer',
    cancel: 'Cancel',
    fee: 'Fee',
    free: 'Free',
    to: 'To',
    sent: 'Money sent',
    back: 'Back to Home',
    desc: 'Description',
    create: 'Create link',
    ready: 'Payment link ready',
    copy: 'Copy link',
    copied: 'Copied',
    share: 'Share',
    linkNote: 'Anyone can open this link in their browser to pay (simulated test rails).',
    business: 'Business Hub',
    status: 'Status',
    currency: 'Currency',
    createMerchantAccount: 'Add currency account',
    createBusiness: 'Create a business',
    legalName: 'Legal name',
    displayName: 'Display name',
    registrationNumber: 'Registration number',
    submitKyb: 'Submit KYB details',
    kyb: 'KYB status',
    settlement: 'Settlement status',
    createMerchantLink: 'Create merchant payment link',
    offerName: 'Offer name',
    createOffer: 'Create offer',
    campaignName: 'Campaign name',
    campaignBudget: 'Campaign budget',
    createCampaign: 'Create points campaign',
    submitCampaignReview: 'Submit for review',
    archiveCampaign: 'Archive campaign',
    campaignAudit: 'Review history',
    noCampaignAudit: 'No history yet',
    businessNote: 'Document uploads and live settlement remain disabled in prototype mode.',
    analytics: 'Business analytics',
    last30days: 'Last 30 days',
    paymentLinks: 'Payment links',
    paidPayments: 'Paid',
    conversion: 'Conversion',
    language: 'Language',
    logout: 'Log out',
    sessions: 'Devices & sessions',
    currentDevice: 'This device',
    otherDevice: 'Other session',
    revoke: 'Revoke',
    logoutAll: 'Log out all devices',
    topup: 'Add test balance',
    instapay: 'InstaPay',
    card: 'Bank Card',
    wallet: 'Mobile Wallet',
    prototype: 'Prototype mode — no real money',
    mock: 'Top-up methods are simulated. No real money is charged.',
    kTopup: 'Wallet Top-up',
    kLink: 'Payment Link',
    kSend: 'Money Sent',
    kReceive: 'Money Received',
    network: 'Cannot reach the API server. Make sure the backend is running.',
    invalidPhone: 'Invalid mobile number',
    invalidAmount: 'Invalid amount',
    funds: 'Insufficient balance',
    missing: 'Recipient is not registered',
    session: 'Session expired. Please sign in again.',
    generic: 'Something went wrong. Try again.',
    rateLimit: 'Too many attempts. Please try again later.',
    paymentDeclined: 'Payment was declined',
    serviceUnavailable: 'Service is temporarily unavailable',
    invalidRequest: 'Please check the details and try again.',
  },
};

export type Copy = typeof T.en;

export const moneyParts = (minor: number) => {
  const neg = minor < 0;
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 100).toLocaleString('en-US');
  const dec = String(abs % 100).padStart(2, '0');
  return { sign: neg ? '-' : '', whole, dec };
};

export const money = (minor: number) => {
  const { sign, whole, dec } = moneyParts(minor);
  return `${sign}${whole}.${dec}`;
};

export const parseMoney = (s: string): number | null => {
  const m = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(s.trim());
  if (!m) return null;
  const n = Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0'));
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

export const validPhone = (s: string, countryCode: MarketCode = 'EG') => {
  const raw = s.trim();
  const digits = raw.replace(/[^0-9]/g, '');
  const rules: Record<MarketCode, { dial: string; length: number; first: string; second?: string; localZero: boolean }> = {
    EG: { dial: '20', length: 10, first: '1', second: '0125', localZero: true },
    AE: { dial: '971', length: 9, first: '5', localZero: true },
    SA: { dial: '966', length: 9, first: '5', localZero: true },
    GB: { dial: '44', length: 10, first: '7', localZero: true },
    US: { dial: '1', length: 10, first: '23456789', localZero: false },
  };
  const rule = rules[countryCode];
  let national = digits;
  if (raw.startsWith('+')) {
    if (!digits.startsWith(rule.dial)) return false;
    national = digits.slice(rule.dial.length);
  } else if (raw.startsWith('00')) {
    if (!digits.startsWith('00' + rule.dial)) return false;
    national = digits.slice(2 + rule.dial.length);
  } else if (rule.localZero && national.startsWith('0')) {
    national = national.slice(1);
  } else if (!rule.localZero && national.startsWith(rule.dial) && national.length === rule.dial.length + rule.length) {
    national = national.slice(rule.dial.length);
  }
  if (national.length !== rule.length || !rule.first.includes(national[0] ?? '')) return false;
  return !rule.second || rule.second.includes(national[1] ?? '');
};

export const makeKey = () => 'fawran-' + Date.now() + '-' + Math.random().toString(36).slice(2, 12);

/**
 * Strips raw internal ledger/provider references (e.g. `mock_uuid:topup:EGP:...`)
 * into clean human-friendly subtitles while keeping real user-written notes intact.
 */
export const formatTxSubtitle = (memo: string | null | undefined, createdAt: string, lang: Lang): string => {
  const dateLabel = new Date(createdAt).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  const m = (memo ?? '').trim();
  if (!m) return dateLabel;
  if (/^(mock_|fawran-|blnk_|txn_|link_|req_)/i.test(m) || m.includes(':topup:') || m.includes(':transfer:')) {
    if (m.includes(':instapay')) return (lang === 'ar' ? 'إنستاباي' : 'InstaPay') + ' · ' + dateLabel;
    if (m.includes(':card')) return (lang === 'ar' ? 'بطاقة بنكية' : 'Bank Card') + ' · ' + dateLabel;
    if (m.includes(':wallet')) return (lang === 'ar' ? 'محفظة إلكترونية' : 'Mobile Wallet') + ' · ' + dateLabel;
    return dateLabel;
  }
  return m;
};
