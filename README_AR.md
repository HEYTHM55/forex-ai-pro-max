# FOREX AI PRO MAX

نسخة أولية من Worker لبوت تيليجرام تعليمي ومحاكاة افتراضية فقط. لا تنفذ صفقات حقيقية ولا تقدم توصيات مالية.

## الملفات
- `index.js`: كود Cloudflare Worker ومعالج Telegram webhook.
- `wrangler.toml`: إعداد Worker وربط قاعدة D1.

## إعداد Cloudflare بعد ربط GitHub
1. أضف Secret باسم `TELEGRAM_BOT_TOKEN` وضع فيه توكن البوت من BotFather.
2. تأكد من وجود D1 binding باسم `DB`، وقاعدة البيانات `forex_ai_pro_max_db`.
3. اضبط Webhook على: `https://YOUR-WORKER.workers.dev/telegram`.
4. اختبر `https://YOUR-WORKER.workers.dev/health`.

لا تضع توكن Telegram داخل ملفات GitHub أو داخل الكود.
