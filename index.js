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
      return Response.json({
        ok: true,
        service: "FOREX AI PRO MAX",
        telegramTokenConfigured: Boolean(env.TELEGRAM_BOT_TOKEN),
        databaseBound: Boolean(env.DB)
      });
    }

    if (url.pathname === "/telegram-test") {
      if (!env.TELEGRAM_BOT_TOKEN) {
        return Response.json({ ok: false, error: "TELEGRAM_BOT_TOKEN secret is missing" }, { status: 503 });
      }
      try {
        const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/getMe`);
        const result = await response.json().catch(() => ({}));
        return Response.json({
          ok: Boolean(response.ok && result.ok),
          telegram: response.ok && result.ok ? "connected" : "error",
          bot_username: result.result?.username || null,
          bot_name: result.result?.first_name || null,
          error_code: result.error_code || null,
          description: result.description || null
        }, { status: response.ok && result.ok ? 200 : 502 });
      } catch (error) {
        return Response.json({ ok: false, telegram: "error", description: String(error.message || error) }, { status: 502 });
      }
    }

    if (url.pathname === "/webhook-info") {
      if (!env.TELEGRAM_BOT_TOKEN) {
        return Response.json({ ok: false, error: "TELEGRAM_BOT_TOKEN secret is missing" }, { status: 503 });
      }
      try {
        const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/getWebhookInfo`);
        const result = await response.json().catch(() => ({}));
        return Response.json({
          ok: Boolean(response.ok && result.ok),
          webhook_url: result.result?.url || "",
          pending_update_count: result.result?.pending_update_count ?? null,
          last_error_message: result.result?.last_error_message || null,
          description: result.description || null
        }, { status: response.ok && result.ok ? 200 : 502 });
      } catch (error) {
        return Response.json({ ok: false, description: String(error.message || error) }, { status: 502 });
      }
    }

    if (url.pathname === "/db-test") {
      if (!env.DB) return Response.json({ ok: false, error: "D1 binding DB is missing" }, { status: 503 });
      try {
        const result = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();
        return Response.json({ ok: true, database: "connected", tables: (result.results || []).map(row => row.name) });
      } catch (error) {
        return Response.json({ ok: false, database: "error", message: String(error.message || error) }, { status: 500 });
      }
    }

    if (url.pathname === "/telegram" && request.method === "POST") {
      let update;
      try {
        update = await request.json();
      } catch {
        return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
      }
      try {
        await handleUpdate(update, env);
        return Response.json({ ok: true, received: true });
      } catch (error) {
        console.error("Telegram update error:", error);
        return Response.json({ ok: false, error: "Update processing failed" }, { status: 500 });
      }
    }

    return new Response("FOREX AI PRO MAX is online", { status: 200 });
  }
};

async function telegram(method, payload, env) {
  if (!env.TELEGRAM_BOT_TOKEN) {
    console.error("Missing TELEGRAM_BOT_TOKEN secret");
    return null;
  }
  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) {
    console.error(`Telegram ${method} failed:`, result);
  }
  return result;
}

async function handleUpdate(update, env) {
  if (update.callback_query) {
    const callback = update.callback_query;
    const chatId = callback.message?.chat?.id;
    const replies = {
      analysis: "📊 التحليل التعليمي قيد التجهيز. سنعرض مفاهيم السوق والمؤشرات لأغراض التعلم فقط، وليس كتوصيات تداول.",
      demo: "🧪 المحفظة الافتراضية مخصصة للتدريب فقط، دون أموال حقيقية أو تنفيذ صفقات.",
      learn: "📚 ابدأ بتعلم أزواج العملات، سعر العرض والطلب، النقاط، التقلب، وإدارة المخاطر. لا تستخدم الرافعة المالية دون فهم مخاطرها.",
      status: `✅ البوت يستقبل التحديثات. قاعدة البيانات: ${env.DB ? "مربوطة" : "غير مربوطة"}.`
    };
    await telegram("answerCallbackQuery", { callback_query_id: callback.id }, env);
    if (chatId) {
      await telegram("sendMessage", {
        chat_id: chatId,
        text: replies[callback.data] || "اختر أحد أقسام القائمة:",
        reply_markup: MENU
      }, env);
    }
    return;
  }

  const message = update.message;
  if (!message?.chat?.id) return;
  const chatId = message.chat.id;
  const text = (message.text || "").trim();
  const firstName = message.from?.first_name || "صديقنا";

  if (env.DB && message.from?.id) {
    try {
      await env.DB.prepare(
        "INSERT OR IGNORE INTO users (telegram_id, username) VALUES (?, ?)"
      ).bind(String(message.from.id), message.from.username || null).run();
    } catch (error) {
      console.error("User database write skipped:", error);
    }
  }

  let reply;
  if (text === "/start" || text === "/menu") {
    reply = `أهلاً ${firstName} بك في FOREX AI PRO MAX!\n\nمنصة تعليمية لفهم الفوركس والذهب والفضة، مع محاكاة افتراضية فقط. لا تنفذ صفقات حقيقية ولا تقدم ضمانات أرباح.`;
  } else if (text === "/help") {
    reply = "استخدم /start لعرض القائمة. اختر التحليل التعليمي أو المحفظة الافتراضية أو تعلم الفوركس.";
  } else if (text) {
    reply = "وصلت رسالتك بنجاح. استخدم أزرار القائمة لاختيار القسم الذي تريده، أو أرسل /start لعرضها.";
  } else {
    reply = "أستقبل حالياً الرسائل النصية. أرسل /start لعرض القائمة.";
  }

  await telegram("sendMessage", {
    chat_id: chatId,
    text: reply,
    reply_markup: MENU
  }, env);
}
