# دليل النشر على سيرفر حقيقي

الخطوات دي لسيرفر Ubuntu 22.04 أو 24.04 (VPS من أي مزود، 1 جيجا رام تكفي للبداية) ودومين موجّه على IP السيرفر.

## 1. تجهيز السيرفر

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx git ufw curl build-essential
# Node 22
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm i -g pm2

# جدار ناري: SSH وويب بس
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

## 2. رفع المشروع

ارفع فولدر المشروع (من غير `node_modules` ومن غير `.env.local` ومن غير `data/*.db`) على `/var/www/packetandpixel`، بـ `scp` أو `git`.

```bash
cd /var/www/packetandpixel
npm ci
```

## 3. ملف الإعدادات

اعمل الملف `.env.production` (أو `.env.local`) جوّا فولدر المشروع. أهم المتغيرات:

```bash
# أساسي
NEXT_PUBLIC_SITE_URL=https://yourdomain.com
SESSION_SECRET=<شغّل: openssl rand -hex 32 والصق الناتج>
DATABASE_URL=file:./data/app.db

# أمان (مهم لما تكون ورا Nginx)
TRUST_PROXY=true
REQUIRE_ADMIN_2FA=true

# الإيميل (لكود الاسترجاع وتأكيد الحساب وإيميلات الطلبات)
SMTP_HOST=...
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...
SMTP_FROM="packetandpixel <no-reply@yourdomain.com>"
SUPPORT_EMAIL=support@yourdomain.com

# الدفع: Paymob / Kashier (حسب اللي هتستخدمه)، وتحويل يدوي، وCAPTCHA اختياري
# شوف .env.example لكل المتغيرات
```

مهم جدًا:
- `SESSION_SECRET`: متغيّروش بعد ما تبدأ. بيتشفّر بيه سر التحقق بخطوتين، ولو اتغيّر الدخول بالخطوتين هيتعطل لكل اللي مفعّله.
- لو فعّلت `REQUIRE_ADMIN_2FA=true`، اعمل حساب الأدمن وفعّل له 2FA قبل ما تقفل الباب على نفسك.
- من غير `SMTP_*` الموقع بيشتغل، بس مفيش إيميلات ولا تأكيد حساب، وكود استرجاع كلمة السر مش هيوصل.

## 4. البناء وقاعدة البيانات

```bash
mkdir -p data
npx drizzle-kit push      # بيعمل الجداول
npm run build
```

حساب الأدمن:

```bash
npm run admin -- you@example.com "كلمة-سر-قوية-هنا" "اسمك"
```

لو الموقع عندك فيه طلاب فعلًا وهتفعّل الإيميل لأول مرة، شغّل الأمر ده مرة واحدة عشان الطلاب الحاليين مايتطلبش منهم تأكيد:

```bash
npm run verify-existing
```

## 5. تشغيل دايم بـ PM2

```bash
pm2 start npm --name packetandpixel -- start
pm2 save
pm2 startup        # انسخ الأمر اللي يطلعه وشغّله
```

التطبيق بيسمع على بورت 3000 داخل السيرفر بس.

## 6. Nginx

الملف `/etc/nginx/sites-available/packetandpixel`:

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    # أكبر ملف فيديو بترفعه (لازم >= VIDEO_MAX_MB)
    client_max_body_size 2100m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        # بنكتب العنوان الحقيقي بنفسنا، فمفيش زائر يقدر يزوّره. ده اللي بيشغّل TRUST_PROXY بأمان.
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";

        # رفع الفيديوهات الكبيرة: من غير تخزين مؤقت وبمهلة طويلة
        proxy_request_buffering off;
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/packetandpixel /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

## 7. HTTPS (مجاني)

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

بيجدّد نفسه تلقائيًا. بعده الموقع بيشتغل على `https://` وترويسة HSTS بتثبّت ده في المتصفح.

## 8. نسخ احتياطي يومي

```bash
crontab -e
```

ضيف السطر ده (كل يوم الساعة 3 الفجر، بيحافظ على آخر 14 نسخة):

```
0 3 * * * cd /var/www/packetandpixel && /usr/bin/npm run backup >> /var/log/pp-backup.log 2>&1
```

النسخ في فولدر `backups/` جوّا المشروع. خدّ نسخة منهم بعيد عن السيرفر كمان (جهازك، أو `rsync` لسيرفر تاني)، لأن نسخة على نفس السيرفر مش بتحميك لو السيرفر نفسه ضاع.

لو الفيديوهات والملفات على S3 أو R2، فعّل الـ versioning أو النسخ الاحتياطي من إعدادات الـ bucket نفسه، لأن السكريبت بينسخ الملفات المحلية بس.

**الاسترجاع:** وقّف الموقع (`pm2 stop packetandpixel`)، انسخ `app.db` من النسخة لـ `data/app.db` وفولدر `uploads` لـ `data/uploads`، وبعدين `pm2 start packetandpixel`.

## 9. التحديث لنسخة جديدة

```bash
cd /var/www/packetandpixel
npm run backup                 # الأول نسخة احتياطية
# ارفع الملفات الجديدة (من غير data و.env)
npm ci
npx drizzle-kit push           # لو في جداول جديدة
npm run build
pm2 restart packetandpixel
```

لو `drizzle-kit push` سألك عن مسح بيانات، اختار **No** وقولي، لأن ده معناه إن في عمود جديد محتاج يتضاف بشكل تاني.

## 10. قبل ما تفتح للناس

- [ ] `https://` شغال، و`http://` بيحوّل عليه
- [ ] حساب الأدمن فعّل 2FA، وأكواد الطوارئ محفوظة بعيد
- [ ] جرّب نسيت كلمة السر بإيميل حقيقي (الكود لازم يوصل)
- [ ] جرّب تسجيل حساب جديد وتأكيد الإيميل
- [ ] جرّب دفعة تجريبية بكل طريقة دفع، وتأكد إن الـ callback بيوصل (Paymob/Kashier محتاجين رابط الموقع الحقيقي في لوحتهم)
- [ ] اقرأ صفحات الشروط والخصوصية والاسترجاع في `src/lib/legal.ts` وعدّل اللي مش مناسب لشغلك (سياسة الاسترجاع المكتوبة افتراضية)
- [ ] جرّب `npm run backup` ورجّع نسخة على سيرفر تجريبي مرة واحدة
- [ ] سجل الأمان في لوحة الأدمن بيسجّل دخولك
