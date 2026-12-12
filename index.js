const MENU = {
  inline_keyboard: [
    [{ text: "📊 تحليل تعليمي", callback_data: "analysis" }],
    [{ text: "🧪 محفظة افتراضية", callback_data: "demo" }],
    [{ text: "📚 تعلم الفوركس", callback_data: "learn" }],
    [{ text: "ℹ️ الحالة", callback_data: "status" }]
  ]
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return Response.json({ ok: true, service: "FOREX AI PRO MAX", database: !!env.DB });
    }
    if (url.pathname === "/telegram" && request.method === "POST") {
      const update = await request.json();
      await handleUpdate(update, env);
      return Response.json({ ok: true });
    }
    return new Response("FOREX AI PRO MAX is online", { status: 200 });
  }
};

async function telegram(method, payload, env) {
  if (!env.TELEGRAM_BOT_TOKEN) return;
  await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
}

async function handleUpdate(update, env) {
  const message = update.message;
  const callback = update.callback_query;
  if (callback) {
    const chatId = callback.message.chat.id;
    const key = callback.data;
    const replies = {
      analysis: "📊 قسم التحليل التعليمي قيد التجهيز. لا تُستخدم هذه النسخة لاتخاذ قرارات مالية أو تنفيذ صفقات.",
      demo: "🧪 المحفظة الافتراضية ستكون للتدريب فقط، دون أموال حقيقية أو تنفيذ صفقات.",
      learn: "📚 الفوركس هو سوق تبادل العملات. ابدأ بفهم أزواج العملات، النقاط، والرافعة ومخاطرها قبل أي محاكاة.",
      status: "✅ البوت يعمل. قاعدة البيانات: " + (env.DB ? "متصلة" : "غير مربوطة")
    };
    await telegram("answerCallbackQuery", { callback_query_id: callback.id }, env);
    await telegram("sendMessage", { chat_id: chatId, text: replies[key] || "اختر من القائمة:", reply_markup: MENU }, env);
    return;
  }
  if (!message?.chat?.id) return;
  const chatId = message.chat.id;
  const firstName = message.from?.first_name || "صديقنا";
  if (env.DB && message.from?.id) {
    try {
      await env.DB.prepare("INSERT OR IGNORE INTO users (telegram_id, username) VALUES (?, ?)")
        .bind(String(message.from.id), message.from.username || null).run();
    } catch (_) {}
  }
  await telegram("sendMessage", {
    chat_id: chatId,
    text: `أهلاً ${firstName} في FOREX AI PRO MAX!\nمنصة تعليمية ومحاكاة افتراضية فقط، وليست توصية مالية.`,
    reply_markup: MENU
  }, env);
}
