import { ApiError } from './api';
import { Lang, money } from './i18n';

export type FeedbackTone = 'danger' | 'warning' | 'info' | 'success';
export type FeedbackIcon =
  | 'wallet'
  | 'user_missing'
  | 'card_declined'
  | 'wifi_off'
  | 'clock'
  | 'shield'
  | 'alert'
  | 'check'
  | 'send';

export interface AppFeedback {
  tone: FeedbackTone;
  icon: FeedbackIcon;
  title: string;
  message: string;
  detail?: string;
  actionLabel?: string;
  actionType?: 'topup' | 'edit_recipient' | 'retry' | 'relogin' | 'share_invite';
}

export interface ErrorContext {
  lang: Lang;
  balance?: number;
  attemptedAmount?: number;
  currency?: string;
  isAuthFlow?: boolean;
}

export function classifyError(err: unknown, ctx: ErrorContext): AppFeedback {
  const { lang, balance, attemptedAmount, currency = 'EGP', isAuthFlow } = ctx;
  const ar = lang === 'ar';
  const apiErr = err as ApiError | undefined;
  const status = apiErr?.status;
  const rawMsg = String(apiErr?.message ?? '');
  const msg = rawMsg.toLowerCase();

  // 1. Network / Offline / Timeout
  if (status === 0 || msg === 'network' || msg.includes('network request failed') || msg.includes('aborted')) {
    return {
      tone: 'warning',
      icon: 'wifi_off',
      title: ar ? 'تعذر الاتصال بالسيرفر' : 'Connection Unavailable',
      message: ar
        ? 'لم نتمكن من الوصول لخوادم فوران. تحقق من الاتصال وحاول مرة أخرى.'
        : 'We couldn’t reach Fawran servers right now. Check your connection and try again.',
      actionLabel: ar ? 'إعادة المحاولة' : 'Try Again',
      actionType: 'retry',
    };
  }

  // 2. Insufficient funds (422)
  if (status === 422 || msg.includes('insufficient funds') || msg.includes('insufficient available')) {
    const shortfall =
      balance !== undefined && attemptedAmount !== undefined && attemptedAmount > balance
        ? attemptedAmount - balance
        : null;
    return {
      tone: 'warning',
      icon: 'wallet',
      title: ar ? 'الرصيد غير كافٍ' : 'Insufficient Balance',
      message: ar
        ? 'رصيد محفظتك الحالي لا يكفي لإتمام هذه العملية.'
        : 'Your available wallet balance isn’t enough to complete this transfer.',
      detail:
        balance !== undefined
          ? ar
            ? `المتاح: ${money(balance)} ${currency}${shortfall ? `  •  ينقصك: ${money(shortfall)} ${currency}` : ''}`
            : `Available: ${money(balance)} ${currency}${shortfall ? `  •  Short by ${money(shortfall)} ${currency}` : ''}`
          : undefined,
      actionLabel: currency === 'EGP' ? (ar ? 'إضافة رصيد الآن' : 'Add Money') : undefined,
      actionType: currency === 'EGP' ? 'topup' : undefined,
    };
  }

  // 3. Payment declined (402)
  if (status === 402 || msg.includes('declined')) {
    return {
      tone: 'danger',
      icon: 'card_declined',
      title: ar ? 'تم رفض عملية الدفع' : 'Payment Declined',
      message: ar
        ? 'تم رفض الدفع من مزود الخدمة. جرّب وسيلة دفع أخرى أو راجع المبلغ.'
        : 'The payment provider declined this charge. Try another method or amount.',
      detail: ar ? 'لم يتم خصم أي مبلغ من حسابك.' : 'No funds were deducted from your account.',
    };
  }

  // 4. Rate limited / OTP cooldown (429)
  if (status === 429 || msg.includes('too many') || msg.includes('please wait')) {
    return {
      tone: 'warning',
      icon: 'clock',
      title: ar ? 'يرجى الانتظار قليلاً' : 'Slow Down a Moment',
      message: msg.includes('please wait')
        ? ar
          ? 'يمكنك طلب كود تأكيد جديد بعد 60 ثانية من آخر محاولة.'
          : 'You can request a new verification code 60 seconds after the last one.'
        : ar
        ? 'تجاوزت الحد المسموح من المحاولات. حاول مرة أخرى بعد بضع دقائق.'
        : 'Too many attempts from this device or network. Please try again in a few minutes.',
    };
  }

  // 5. Auth / OTP specific 401s
  if (status === 401) {
    if (isAuthFlow || msg.includes('wrong code')) {
      return {
        tone: 'danger',
        icon: 'shield',
        title: msg.includes('expired')
          ? ar ? 'انتهت صلاحية الكود' : 'Code Expired'
          : ar ? 'كود التأكيد غير صحيح' : 'Incorrect Verification Code',
        message: msg.includes('expired')
          ? ar ? 'انتهت صلاحية كود التأكيد أو استنفدت المحاولات. اطلب كودًا جديدًا.' : 'This code has expired or reached max attempts. Request a new code.'
          : ar ? 'تأكد من إدخال الأرقام الستة بشكل صحيح وحاول مرة أخرى.' : 'Double-check the 6-digit code and try again.',
      };
    }
    return {
      tone: 'warning',
      icon: 'shield',
      title: ar ? 'انتهت الجلسة' : 'Session Expired',
      message: ar ? 'تم تسجيل خروجك لحماية حسابك. سجّل الدخول مرة أخرى للمتابعة.' : 'For your security, your session has expired. Please sign in again.',
      actionLabel: ar ? 'تسجيل الدخول' : 'Sign In Again',
      actionType: 'relogin',
    };
  }

  // 6. Self transfer / self request
  if (msg.includes('same account') || msg.includes('yourself') || msg.includes('own referral')) {
    return {
      tone: 'info',
      icon: 'alert',
      title: ar ? 'عملية غير مسموحة' : 'Cannot Send to Yourself',
      message: ar
        ? 'لا يمكنك التحويل أو إرسال طلب دفع إلى رقم حسابك الشخصي.'
        : 'Choose a different recipient phone number — you can’t transfer to or request from yourself.',
      actionLabel: ar ? 'تغيير المستلم' : 'Change Recipient',
      actionType: 'edit_recipient',
    };
  }

  // 7. Recipient not found / no wallet in currency (404)
  if (status === 404 || msg.includes('does not have a wallet') || msg.includes('not found')) {
    return {
      tone: 'info',
      icon: 'user_missing',
      title: msg.includes('wallet')
        ? ar ? 'المستلم غير مسجل بهذه العملة' : 'Recipient Not Found'
        : ar ? 'غير موجود' : 'Not Found',
      message: msg.includes('wallet')
        ? ar
          ? `لا يوجد مستخدم مسجل على فوران بمحفظة ${currency} لهذا الرقم.`
          : `No Fawran account with an active ${currency} wallet matches this phone number.`
        : ar
        ? 'لم يتم العثور على البيانات المطلوبة. قد تكون العملية منتهية أو ملغاة.'
        : 'We couldn’t find that record. It may have been cancelled or expired.',
      actionLabel: msg.includes('wallet') ? (ar ? 'تغيير المستلم' : 'Edit Recipient') : undefined,
      actionType: msg.includes('wallet') ? 'edit_recipient' : undefined,
    };
  }

  // 8. Expired payment request or conflict (409)
  if (status === 409 || msg.includes('expired') || msg.includes('already') || msg.includes('settlement is blocked')) {
    return {
      tone: 'warning',
      icon: 'alert',
      title: msg.includes('settlement')
        ? ar ? 'تسوية التاجر غير مفعلة' : 'Merchant Checkout Disabled'
        : msg.includes('expired')
        ? ar ? 'انتهت صلاحية الطلب' : 'Request Expired'
        : ar ? 'العملية غير متاحة حاليًا' : 'Action Unavailable',
      message: msg.includes('settlement')
        ? ar ? 'مدفوعات التجار والتسوية معطلة في النسخة التجريبية.' : 'Merchant settlement is currently disabled in prototype mode.'
        : msg.includes('expired')
        ? ar ? 'تجاوز هذا الطلب المدة المسموحة (24 ساعة).' : 'This payment request expired after 24 hours.'
        : ar ? 'تمت معالجة هذه العملية مسبقًا أو أنها قيد التنفيذ الآن.' : 'This item was already processed or is currently in progress.',
    };
  }

  // 9. Service unavailable (503) — e.g. Blnk unreachable or ledger guard
  if (status === 503) {
    return {
      tone: 'danger',
      icon: 'alert',
      title: ar ? 'الخدمة غير متاحة مؤقتًا' : 'Service Temporarily Unavailable',
      message: ar
        ? 'نظام المحفظة مشغول أو غير متاح مؤقتًا. لم يتم خصم أي أموال — حاول مرة أخرى.'
        : 'The ledger service is temporarily unavailable. No funds were lost — please retry in a moment.',
      detail: rawMsg && rawMsg.length < 140 ? rawMsg : undefined,
      actionLabel: ar ? 'إعادة المحاولة' : 'Retry',
      actionType: 'retry',
    };
  }

  // 10. Invalid phone / amount / 400 validation errors
  if (msg.includes('phone') || msg.includes('mobile') || msg.includes('prefix')) {
    return {
      tone: 'warning',
      icon: 'alert',
      title: ar ? 'رقم الموبايل غير صحيح' : 'Invalid Mobile Number',
      message: ar
        ? 'تأكد من صحة الرقم ومطابقته للدولة المختارة (مثال لمصر: 010xxxxxxxx).'
        : 'Check the mobile number and selected country code (e.g. 010 1234 5678 for Egypt).',
      actionLabel: ar ? 'تعديل الرقم' : 'Edit Number',
      actionType: 'edit_recipient',
    };
  }

  if (msg.includes('amount') || msg.includes('max') || msg.includes('limit')) {
    return {
      tone: 'warning',
      icon: 'alert',
      title: ar ? 'المبلغ غير صالح' : 'Invalid Amount',
      message: ar
        ? 'أدخل مبلغًا صحيحًا أكبر من صفر وبحد أقصى 50,000.00 للعملية الواحدة.'
        : 'Enter a valid amount greater than 0 and up to 50,000.00 per transaction.',
    };
  }

  // Fallback
  return {
    tone: 'danger',
    icon: 'alert',
    title: ar ? 'حدث خطأ غير متوقع' : 'Something Went Wrong',
    message: ar ? 'تعذر إتمام العملية الآن. يرجى المحاولة مرة أخرى.' : 'We couldn’t complete that action right now. Please try again.',
    detail: status ? `Error ${status}` : undefined,
  };
}
