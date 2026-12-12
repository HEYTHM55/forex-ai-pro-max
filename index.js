const SERVICE = "FOREX AI PRO MAX";
const WEBHOOK_PATH = "/telegram";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders() });
    }

    if (path === "/" && request.method === "GET") {
      return json({ ok: true, service: SERVICE, status: "online", mode: "educational-and-virtual-only" });
    }

    if (path === "/health" && request.method === "GET") {
      return json({
        ok: true,
        service: SERVICE,
        telegramTokenConfigured: Boolean(env.TELEGRAM_BOT_TOKEN),
        databaseConfigured: Boolean(env.DB),
        mode: "educational-and-virtual-only"
      });
    }

    if (path === "/db-test" && request.method === "GET") {
      if (!env.DB) return json({ ok: false, database: "not_configured" }, 503);
      try {
        const result = await env.DB.prepare(
          "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
        ).all();
        return json({ ok: true, database: "connected", tables: (result.results || []).map(x => x.name) });
      } catch (error) {
        return json({ ok: false, database: "error", message: safeError(error) }, 500);
      }
    }

    if (path === "/telegram-test" && request.method === "GET") {
      const result = await telegramCall(env, "getMe", {});
      if (!result.ok) return json({ ok: false, telegram: "not_connected", error: result.description || "Telegram API error" }, 502);
      return json({
        ok: true,
        telegram: "connected",
        bot_username: result.result.username,
        bot_name: result.result.first_name
      });
    }

    if (path === "/set-webhook" && request.method === "GET") {
      if (!env.TELEGRAM_BOT_TOKEN) return json({ ok: false, error: "Missing TELEGRAM_BOT_TOKEN secret" }, 500);
      const webhookUrl = `${url.origin}${WEBHOOK_PATH}`;
      const result = await telegramCall(env, "setWebhook", {
        url: webhookUrl,
        allowed_updates: ["message", "callback_query"],
        drop_pending_updates: false
      });
      return json({ ok: Boolean(result.ok), webhook_url: webhookUrl, telegram: result });
    }

    if (path === "/webhook-info" && request.method === "GET") {
      const result = await telegramCall(env, "getWebhookInfo", {});
      return json({ ok: Boolean(result.ok), telegram: result });
    }

    if (path === WEBHOOK_PATH && request.method === "POST") {
      let update;
      try {
        update = await request.json();
      } catch {
        return json({ ok: false, error: "Invalid JSON" }, 400);
      }
      try {
        await handleTelegramUpdate(update, env);
      } catch (error) {
        console.error("Telegram update error:", safeError(error));
      }
      return json({ ok: true, received: true });
    }

    return json({ ok: false, error: "Not found" }, 404);
  }
};

async function handleTelegramUpdate(update, env) {
  if (update.callback_query) {
    const query = update.callback_query;
    await telegramCall(env, "answerCallbackQuery", { callback_query_id: query.id });
    const chatId = query.message?.chat?.id;
    if (chatId) await handleMenuAction(chatId, query.data || "", env);
    return;
  }

  const message = update.message;
  if (!message?.chat?.id) return;
  const chatId = message.chat.id;
  const text = (message.text || "").trim();

  if (text === "/start" || text === "/start@") {
    await sendMessage(env, chatId,
      "مرحباً بك في FOREX AI PRO MAX 🚀\n\nمنصة تعليمية لتحليل الأسواق والتجربة الافتراضية فقط.\nلا تنفّذ صفقات حقيقية ولا تقدّم ضمانات ربح.",
      mainKeyboard()
    );
    return;
  }

  if (text === "/help" || text === "القائمة") {
    await sendMessage(env, chatId, "اختر خدمة من القائمة:", mainKeyboard());
    return;
  }

  if (text.startsWith("/")) {
    await sendMessage(env, chatId, "الأمر غير معروف. اضغط /start لعرض القائمة.", mainKeyboard());
    return;
  }

  if (text) {
    await sendMessage(env, chatId,
      "وصلت رسالتك ✅\nاستخدم أزرار القائمة للوصول إلى أدوات التحليل التعليمي والمحفظة الافتراضية.",
      mainKeyboard()
    );
  }
}

function mainKeyboard() {
  return {
    inline_keyboard: [
      [{ text: "📊 تحليل تعليمي", callback_data: "analysis" }, { text: "⚡ فرصة افتراضية", callback_data: "virtual" }],
      [{ text: "🌐 حالة السوق", callback_data: "market" }, { text: "📈 لوحة المؤشرات", callback_data: "indicators" }],
      [{ text: "🧠 الاستراتيجيات", callback_data: "strategies" }, { text: "📰 الأخبار الاقتصادية", callback_data: "news" }],
      [{ text: "💼 المحفظة الافتراضية", callback_data: "portfolio" }, { text: "🧾 سجل التجربة", callback_data: "history" }],
      [{ text: "ℹ️ المساعدة", callback_data: "help" }]
    ]
  };
}

async function handleMenuAction(chatId, action, env) {
  const messages = {
    analysis: "📊 التحليل التعليمي\n\nهذه النسخة جاهزة لاستقبال وحدة بيانات السوق. لم يتم ربط مصدر أسعار مباشر بعد، لذلك لن نخترع سعراً أو مؤشرات.\n\nأرسل الرمز الذي تريد دراسته مثل EURUSD أو XAUUSD.",
    virtual: "⚡ الفرصة الافتراضية\n\nوضع المحاكاة فقط مفعّل. لا توجد إشارة تداول مؤكدة حالياً لأن مصدر بيانات السوق غير مربوط.\nيمكنك استخدام هذه الصفحة لتجربة أفكارك دون أموال حقيقية.",
    market: "🌐 حالة النظام\n\nالبوت متصل بتيليجرام عند نجاح إعداد Webhook.\nتحليل الأسعار المباشر يحتاج إلى مصدر بيانات خارجي، ولن نعرض أسعاراً غير موثوقة.",
    indicators: "📈 لوحة المؤشرات\n\nالوحدات المخطط لها: RSI وMACD والمتوسطات المتحركة وATR.\nلن تُحسب المؤشرات حتى تتوفر بيانات شموع موثوقة.",
    strategies: "🧠 الاستراتيجيات التعليمية\n\nيمكنك دراسة الاتجاه، الدعم والمقاومة، RSI، MACD، والمتوسطات المتحركة.\nكل النتائج تعليمية وليست توصية مالية.",
    news: "📰 الأخبار الاقتصادية\n\nقسم الأخبار جاهز كواجهة. لم يتم ربط مزود أخبار بعد، لذلك لا توجد أخبار مباشرة معروضة.",
    portfolio: "💼 المحفظة الافتراضية\n\nهذه النسخة لا تنفّذ تداولاً حقيقياً. يمكن إضافة رصيد افتراضي وسجل محاكاة في مرحلة لاحقة.",
    history: "🧾 سجل التجربة\n\nلا توجد تجارب محفوظة في هذه النسخة بعد. سيتم تفعيل الحفظ عند اعتماد مخطط قاعدة البيانات النهائي.",
    help: "ℹ️ المساعدة\n\nاضغط /start لعرض القائمة. جميع الأدوات تعليمية وافتراضية فقط."
  };
  await sendMessage(env, chatId, messages[action] || "اختر خدمة من القائمة:", mainKeyboard());
}

async function sendMessage(env, chatId, text, replyMarkup) {
  const payload = { chat_id: chatId, text, disable_web_page_preview: true };
  if (replyMarkup) payload.reply_markup = replyMarkup;
  const result = await telegramCall(env, "sendMessage", payload);
  if (!result.ok) console.error("sendMessage failed:", result.description || "unknown error");
  return result;
}

async function telegramCall(env, method, payload) {
  if (!env.TELEGRAM_BOT_TOKEN) {
    return { ok: false, description: "TELEGRAM_BOT_TOKEN secret is missing" };
  }
  try {
    const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload)
    });
    return await response.json();
  } catch (error) {
    return { ok: false, description: safeError(error) };
  }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...corsHeaders() }
  });
}

function corsHeaders() {
  return { "access-control-allow-origin": "*", "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "content-type" };
}

function safeError(error) {
  return String(error?.message || error || "Unknown error").slice(0, 300);
}
