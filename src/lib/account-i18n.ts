import type { Locale } from "@/lib/i18n";

const en = {
  forgotLink: "Forgot your password?",
  forgotTitle: "Reset your password",
  forgotBody: "Enter your email and we will email you a 6-digit code to choose a new password.",
  sendLink: "Send me a code",
  sentTitle: "Check your email",
  sentBody:
    "If an account exists for this email, a 6-digit code is on its way. It works for 15 minutes. Enter it below with your new password. If nothing arrives, check spam or contact support.",
  codeLabel: "6-digit code from your email",
  badCode: "The code is wrong or expired. Check it, or ask for a new one.",
  resendCode: "Send a new code",
  backToLogin: "Back to log in",
  resetTitle: "Choose a new password",
  newPassword: "New password",
  confirmPassword: "Repeat the new password",
  savePassword: "Save password",
  mismatch: "The two passwords do not match.",
  short: "Use at least 8 characters.",
  badLink: "This reset link is invalid or has expired.",
  badLinkBody: "Request a new link and try again.",
  doneTitle: "Password changed",
  doneBody: "You can now log in with your new password.",
  tooMany: "Too many attempts. Please try again later.",
  adminReset: "Reset link",
  adminResetHint: "Copy this link and send it to the student. It works for one hour.",
  mailSubject: "Reset your packetandpixel password",
  mailBody: (code: string) =>
    `We received a request to reset your packetandpixel password.

Your code: ${code}

It works for 15 minutes. Never share it with anyone, including support.

If you did not ask for this, ignore this email.`,
  legalTitle: { terms: "Terms of use", privacy: "Privacy policy", refund: "Refund policy" },
  legalUpdated: "Last updated",
  legalHeading: "Legal",
  navAccount: "Account",
  accountTitle: "Your account",
  profile: "Profile",
  fullName: "Full name",
  emailReadonly: "Email (cannot be changed here)",
  saveName: "Save name",
  nameSaved: "Name saved.",
  nameShort: "Enter your full name.",
  passwordSection: "Change password",
  currentPassword: "Current password",
  passwordChanged: "Password changed.",
  wrongPassword: "The current password is incorrect.",
  paidSubject: (course: string) => `You are enrolled: ${course}`,
  paidBody: (name: string, course: string, link: string) =>
    `Hi ${name},\n\nWe received your payment for "${course}". You can start learning now:\n${link}\n\nThank you.`,
  rejectedSubject: (course: string) => `Payment not confirmed: ${course}`,
  rejectedBody: (name: string, course: string) =>
    `Hi ${name},\n\nWe could not confirm your payment for "${course}". If you already paid, reply to this email with your receipt and we will check it.`,
};

const ar: typeof en = {
  forgotLink: "نسيت كلمة السر؟",
  forgotTitle: "استرجاع كلمة السر",
  forgotBody: "اكتب بريدك الإلكتروني وهنبعتلك كود من 6 أرقام تختار بيه كلمة سر جديدة.",
  sendLink: "ابعتلي الكود",
  sentTitle: "شوف بريدك",
  sentBody:
    "لو في حساب بالبريد ده، كود من 6 أرقام في طريقه ليك وصالح 15 دقيقة. اكتبه تحت مع كلمة السر الجديدة. لو مجاش، شوف الرسائل المزعجة (Spam) أو كلّم الدعم.",
  codeLabel: "الكود المكوّن من 6 أرقام اللي وصلك على الإيميل",
  badCode: "الكود غلط أو انتهى. راجعه أو اطلب كود جديد.",
  resendCode: "ابعتلي كود جديد",
  backToLogin: "الرجوع لتسجيل الدخول",
  resetTitle: "اختار كلمة سر جديدة",
  newPassword: "كلمة السر الجديدة",
  confirmPassword: "أعد كتابة كلمة السر",
  savePassword: "حفظ كلمة السر",
  mismatch: "كلمتا السر مش متطابقتين.",
  short: "استخدم 8 حروف على الأقل.",
  badLink: "رابط الاسترجاع غير صالح أو انتهت صلاحيته.",
  badLinkBody: "اطلب رابط جديد وجرّب تاني.",
  doneTitle: "تم تغيير كلمة السر",
  doneBody: "تقدر دلوقتي تسجل دخول بكلمة السر الجديدة.",
  tooMany: "محاولات كتير. جرّب تاني بعد شوية.",
  adminReset: "رابط استرجاع",
  adminResetHint: "انسخ الرابط وابعته للطالب. صالح لمدة ساعة.",
  mailSubject: "استرجاع كلمة السر في packetandpixel",
  mailBody: (code: string) =>
    `وصلنا طلب لاسترجاع كلمة السر في packetandpixel.

الكود بتاعك: ${code}

صالح لمدة 15 دقيقة. متديهوش لأي حد، حتى الدعم.

لو مطلبتش ده، تجاهل الرسالة.`,
  legalTitle: { terms: "شروط الاستخدام", privacy: "سياسة الخصوصية", refund: "سياسة الاسترجاع" },
  legalUpdated: "آخر تحديث",
  legalHeading: "قانوني",
  navAccount: "حسابي",
  accountTitle: "حسابك",
  profile: "البيانات الشخصية",
  fullName: "الاسم الكامل",
  emailReadonly: "البريد الإلكتروني (مينفعش يتغير من هنا)",
  saveName: "حفظ الاسم",
  nameSaved: "تم حفظ الاسم.",
  nameShort: "اكتب اسمك الكامل.",
  passwordSection: "تغيير كلمة السر",
  currentPassword: "كلمة السر الحالية",
  passwordChanged: "تم تغيير كلمة السر.",
  wrongPassword: "كلمة السر الحالية غلط.",
  paidSubject: (course: string) => `تم تسجيلك في الكورس: ${course}`,
  paidBody: (name: string, course: string, link: string) =>
    `أهلاً ${name}،\n\nاستلمنا دفعك لكورس "${course}". تقدر تبدأ التعلم دلوقتي:\n${link}\n\nشكراً ليك.`,
  rejectedSubject: (course: string) => `لم يتم تأكيد الدفع: ${course}`,
  rejectedBody: (name: string, course: string) =>
    `أهلاً ${name}،\n\nمقدرناش نأكد دفعك لكورس "${course}". لو دفعت فعلاً، ردّ على الرسالة دي مع صورة الإيصال وهنراجعه.`,
};

export const account = (lang: Locale) => (lang === "ar" ? ar : en);
