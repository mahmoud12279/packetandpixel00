import type { Locale } from "@/lib/i18n";

export type LegalDoc = "terms" | "privacy" | "refund";
export const legalDocs: LegalDoc[] = ["terms", "privacy", "refund"];
export const LEGAL_UPDATED = "2026-11-21";

type Section = { h: string; p: string[] };

/**
 * Starting-point texts. They describe how the platform actually works, but they are a template,
 * not legal advice: have them reviewed, and edit the refund terms to match your own policy.
 */
const en: Record<LegalDoc, Section[]> = {
  terms: [
    { h: "Using the platform", p: ["packetandpixel is an online academy for cybersecurity courses. By creating an account you agree to these terms.", "You must give accurate information and keep your password private. You are responsible for activity on your account."] },
    { h: "Course access", p: ["Buying a course gives you a personal, non-transferable licence to watch and read its material for your own learning.", "Do not share your account, copy, resell or publish course videos, PDFs or other material."] },
    { h: "Hands-on security content", p: ["Techniques taught here must only be used on systems you own or have written permission to test. You are solely responsible for how you use what you learn."] },
    { h: "Certificates", p: ["A certificate is issued when you finish every lesson and pass the quizzes. Anyone can verify it with its code. We may withdraw a certificate obtained by cheating."] },
    { h: "Payments", p: ["Prices are shown in Egyptian pounds. Card and wallet payments are processed by our payment partners; we never see or store your card number.", "For manual transfers, access starts after we confirm the receipt."] },
    { h: "Changes and liability", p: ["We may update courses and these terms. Continued use means you accept the changes.", "The material is provided for education. We are not liable for losses that result from how it is used, to the extent the law allows."] },
  ],
  privacy: [
    { h: "What we collect", p: ["Your name, email address and a hashed password (we cannot read your password).", "Your learning activity: enrolled courses, completed lessons and quiz scores.", "Order details, and payment receipts you upload for manual transfers. Card details go straight to the payment provider."] },
    { h: "How we use it", p: ["To run your account, give you access to courses, issue certificates and process payments. We do not sell your data and we do not run third-party advertising or analytics."] },
    { h: "Cookies", p: ["We use only essential cookies: your login session, your language and your theme."] },
    { h: "Who sees it", p: ["Our team, and the service providers needed to run the platform such as hosting, email and the payment gateway you choose at checkout. Uploaded receipts are visible only to you and the administrators."] },
    { h: "Your choices", p: ["You can ask us to correct or delete your account and data by emailing us. Records we must keep for payments may be kept as the law requires."] },
  ],
  refund: [
    { h: "Refund window", p: ["If a course is not right for you, ask for a refund within 7 days of purchase, as long as you have completed less than 20% of its lessons."] },
    { h: "How to ask", p: ["Email us from your account address with your order details. We reply within a few working days."] },
    { h: "How refunds are paid", p: ["Approved refunds go back through the original payment method. Card refunds can take several days to appear. Manual transfers are refunded to the same account or wallet."] },
    { h: "Not refundable", p: ["Courses you have mostly completed, issued certificates, and accounts closed for breaking the terms."] },
  ],
};

const ar: Record<LegalDoc, Section[]> = {
  terms: [
    { h: "استخدام المنصة", p: ["packetandpixel أكاديمية أونلاين لكورسات الأمن السيبراني. بإنشاء حساب أنت موافق على الشروط دي.", "لازم تدخل بيانات صحيحة وتحافظ على سرية كلمة السر. أنت مسؤول عن أي نشاط على حسابك."] },
    { h: "الوصول للكورسات", p: ["شراء الكورس بيديك ترخيص شخصي غير قابل للنقل لمشاهدة المحتوى وقراءته لأغراض تعلمك أنت.", "ممنوع مشاركة حسابك، أو نسخ فيديوهات الكورس وملفاته أو بيعها أو نشرها."] },
    { h: "محتوى الاختراق الأخلاقي", p: ["أي تقنية بتتعلمها هنا تُستخدم بس على أنظمة بتملكها أو معاك إذن كتابي باختبارها. أنت المسؤول الوحيد عن طريقة استخدامك لِما تعلمته."] },
    { h: "الشهادات", p: ["بتتصدر الشهادة لما تخلّص كل الدروس وتنجح في الاختبارات. أي شخص يقدر يتحقق منها بالكود. ممكن نسحب أي شهادة اتحصل عليها بالغش."] },
    { h: "الدفع", p: ["الأسعار بالجنيه المصري. مدفوعات الكروت والمحافظ بتتم عن طريق شركاء الدفع، ومبنشوفش رقم كارتك ولا بنخزنه.", "في التحويل اليدوي، الوصول بيبدأ بعد ما نأكد الإيصال."] },
    { h: "التعديلات والمسؤولية", p: ["ممكن نحدّث الكورسات والشروط دي. استمرارك في الاستخدام معناه موافقتك على التعديلات.", "المحتوى مقدّم للتعليم. مش مسؤولين عن أي خسائر ناتجة عن طريقة استخدامه، في حدود ما يسمح به القانون."] },
  ],
  privacy: [
    { h: "إيه اللي بنجمعه", p: ["اسمك وبريدك الإلكتروني وكلمة سر مشفّرة (مقدرش أقرأ كلمة السر بتاعتك).", "نشاطك التعليمي: الكورسات المسجّل فيها والدروس المكتملة ودرجات الاختبارات.", "بيانات الطلبات، وإيصالات الدفع اللي بترفعها في التحويل اليدوي. بيانات الكارت بتروح مباشرة لشركة الدفع."] },
    { h: "بنستخدمها في إيه", p: ["لتشغيل حسابك وفتح الكورسات وإصدار الشهادات ومعالجة المدفوعات. مبنبيعش بياناتك ومفيش عندنا إعلانات أو تحليلات من أطراف تانية."] },
    { h: "الكوكيز", p: ["بنستخدم الكوكيز الأساسية بس: جلسة تسجيل الدخول واللغة والمظهر."] },
    { h: "مين بيشوفها", p: ["فريقنا، ومقدمو الخدمات اللازمين لتشغيل المنصة زي الاستضافة والبريد وبوابة الدفع اللي بتختارها وقت الشراء. إيصالاتك المرفوعة مش بيشوفها غيرك والأدمن."] },
    { h: "اختياراتك", p: ["تقدر تطلب تصحيح أو حذف حسابك وبياناتك بإرسال إيميل لينا. سجلات المدفوعات ممكن نحتفظ بيها بالقدر اللي القانون بيلزمنا بيه."] },
  ],
  refund: [
    { h: "مدة الاسترجاع", p: ["لو الكورس مش مناسبك، اطلب استرجاع خلال 7 أيام من الشراء، بشرط إنك خلّصت أقل من 20% من دروسه."] },
    { h: "إزاي تطلب", p: ["ابعتلنا إيميل من بريد حسابك مع بيانات الطلب. بنرد خلال أيام عمل قليلة."] },
    { h: "إزاي بتتدفع الفلوس", p: ["الاسترجاع المقبول بيرجع بنفس وسيلة الدفع الأصلية. استرجاع الكروت ممكن ياخد كام يوم لحد ما يظهر. التحويلات اليدوية بترجع لنفس الحساب أو المحفظة."] },
    { h: "غير قابل للاسترجاع", p: ["الكورسات اللي خلّصت أغلبها، والشهادات اللي اتصدرت، والحسابات اللي اتقفلت لمخالفة الشروط."] },
  ],
};

export const legalSections = (doc: LegalDoc, lang: Locale) => (lang === "ar" ? ar : en)[doc];
export const supportEmail = () => process.env.SUPPORT_EMAIL || "";
