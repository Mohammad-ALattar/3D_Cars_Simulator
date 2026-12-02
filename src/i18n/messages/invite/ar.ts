import { type InviteMessages } from './en';

export const ar: InviteMessages = {
  title: (tenantName: string) => `انضم إلى ${tenantName}`,
  subtitle: (email: string, role: string) => `أنت مدعو بصفة ${role} عبر ${email}.`,
  roles: { owner: 'مالك', staff: 'موظف' },
  name: 'اسمك',
  password: 'اختر كلمة مرور',
  confirmPassword: 'أكّد كلمة المرور',
  existingPassword: 'كلمة مرورك الحالية',
  existingAccountHint: 'لديك حساب بالفعل. أدخل كلمة المرور للانضمام.',
  validation: {
    name_required: 'أدخل اسمك.',
    passwords_mismatch: 'كلمتا المرور غير متطابقتين',
    password_too_short: 'استخدم 8 أحرف على الأقل',
    password_too_long: 'استخدم 128 حرفًا كحد أقصى',
  },
  submit: 'قبول الدعوة',
  submitting: 'جارٍ القبول…',
  signedInAs: (email: string) =>
    `أنت مسجّل الدخول باسم ${email}. سيؤدي القبول إلى تسجيل دخولك بالحساب المدعو.`,
  states: {
    invalid: { title: 'دعوة غير صالحة', body: 'رابط الدعوة هذا غير صالح.' },
    expired: {
      title: 'انتهت صلاحية الدعوة',
      body: 'انتهت صلاحية هذه الدعوة. اطلب من مسؤول المنصة إرسال دعوة جديدة.',
    },
    revoked: {
      title: 'أُلغيت الدعوة',
      body: 'لم تعد هذه الدعوة صالحة. اطلب من مسؤول المنصة دعوة جديدة.',
    },
    accepted: {
      title: 'الدعوة مستخدمة مسبقًا',
      body: 'تم قبول هذه الدعوة من قبل. سجّل الدخول للمتابعة.',
    },
  },
  errors: {
    name_required: 'أدخل اسمك.',
    wrong_password: 'كلمة المرور غير صحيحة.',
    conflict: 'تم إنشاء حساب بهذا البريد الإلكتروني للتو. سجّل الدخول بدلًا من ذلك.',
  },
};
