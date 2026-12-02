import { type EmailMessages } from './en';

export const ar: EmailMessages = {
  lead: {
    tenantSubject: (vehicle: string, customer: string) =>
      `طلب عرض سعر جديد: ${vehicle} (${customer})`,
    tenantTitle: 'طلب عرض سعر جديد',
    fields: {
      name: 'الاسم',
      email: 'البريد الإلكتروني',
      phone: 'الهاتف',
      city: 'المدينة / المنطقة',
      zip: 'الرمز البريدي',
      vehicle: 'سيارة العميل',
    },
    configuration: 'التصميم',
    legalNote: 'أغمق من الحد النظامي المحدد',
    notRenderedNote: 'غير ظاهر في المعاينة ثلاثية الأبعاد',
    customerSubject: (tenantName: string) => `استلمنا طلبك: ${tenantName}`,
    customerTitle: (name: string) => `شكرًا، ${name}!`,
    customerBody: (tenantName: string) => `استلم ${tenantName} طلبك وسيتواصل معك بعرض السعر.`,
    customerReach: (reach: string) => ` ويمكنك التواصل معهم أيضًا عبر ${reach}.`,
    yourBuild: 'تصميمك',
    viewDesign: 'اعرض تصميمك',
  },
  invite: {
    subject: (tenantName: string) => `دعوة للانضمام إلى ${tenantName}`,
    title: (tenantName: string) => `أنت مدعو لإدارة ${tenantName}`,
    body: (platformName: string, tenantName: string, role: string) =>
      `دعاك ${platformName} للانضمام إلى ${tenantName} بصفة ${role}. عيّن كلمة المرور للبدء.`,
    roles: { owner: 'مالك', staff: 'موظف' },
    accept: 'قبول الدعوة',
    pasteLink: 'أو الصق هذا الرابط في متصفحك:',
    expires: (date: string) =>
      `يعمل هذا الرابط مرة واحدة وتنتهي صلاحيته في ${date}. إذا لم تكن تتوقع هذه الرسالة فتجاهلها.`,
  },
};
