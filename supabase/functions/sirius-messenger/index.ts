// Sirius Hair messenger: sends queued messages by email (Resend) or SMS (Twilio).
// Runs every 5 minutes from pg_cron, or on demand from the dashboard ("Send now").
// With no provider connected, client messages are marked "manual" so Gemma can send them
// from the dashboard Outbox with one tap on WhatsApp.
//
// Edge function secrets (Supabase > Edge Functions > Secrets), all optional:
//   SIRIUS_RESEND_KEY    Resend API key (re_...)
//   SIRIUS_MAIL_FROM     e.g. "Sirius Hair <bookings@aiengineered.co.uk>" (domain verified in Resend)
//   SIRIUS_REPLY_TO      e.g. Gemma's own email, so replies reach her
//   SIRIUS_TWILIO_SID / SIRIUS_TWILIO_TOKEN / SIRIUS_TWILIO_FROM ("SiriusHair" or +44...)

const SB_URL = "https://areugkrecpsgygndplfk.supabase.co";
const SB_KEY = "sb_publishable_FUYkz8NwJzMi-GhKAGAhOw_YgXC3xy2"; // public key: access is decided by the database

const RESEND = Deno.env.get("SIRIUS_RESEND_KEY") ?? "";
const MAIL_FROM = Deno.env.get("SIRIUS_MAIL_FROM") ?? "Sirius Hair <bookings@aiengineered.co.uk>";
const REPLY_TO = Deno.env.get("SIRIUS_REPLY_TO") ?? "";
const TW_SID = Deno.env.get("SIRIUS_TWILIO_SID") ?? "";
const TW_TOKEN = Deno.env.get("SIRIUS_TWILIO_TOKEN") ?? "";
const TW_FROM = Deno.env.get("SIRIUS_TWILIO_FROM") ?? "";
const SMS_READY = !!(TW_SID && TW_TOKEN && TW_FROM);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...CORS, "Content-Type": "application/json" } });

type Msg = {
  id: string; kind: string; audience: string; to_name: string | null; to_email: string | null;
  to_phone: string | null; subject: string; body: string; attempts: number; is_sample: boolean;
};

async function rpc(fn: string, args: unknown, auth: string | null) {
  const headers: Record<string, string> = { apikey: SB_KEY, "Content-Type": "application/json" };
  if (auth) headers.Authorization = auth; // signed-in team member; otherwise the request runs as a visitor
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers,
    body: JSON.stringify(args),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error((data && (data.message || data.error)) || `RPC ${fn} failed (${r.status})`);
  return data;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

function emailHtml(m: Msg) {
  const paras = esc(m.body).split(/\n{2,}/).map((p) =>
    `<p style="margin:0 0 16px;line-height:1.55">${p.replace(/\n/g, "<br>").replace(/(https?:\/\/[^\s<]+)/g,
      '<a href="$1" style="color:#A43D68;font-weight:600;word-break:break-all">$1</a>')}</p>`).join("");
  return `<!doctype html><html><body style="margin:0;background:#F6F5F8;font-family:Helvetica,Arial,sans-serif;color:#1A1720">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F5F8;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:20px;padding:30px 28px;border:1px solid #E4E1E8">
<tr><td style="font-size:20px;font-weight:700;letter-spacing:-0.01em;padding-bottom:18px">&#10022; Sirius Hair</td></tr>
<tr><td style="font-size:16px">${paras}</td></tr>
<tr><td style="font-size:13px;color:#77717F;padding-top:10px;border-top:1px solid #E4E1E8">Sirius Hair, 9 Arbour View Court, Northampton NN3 8AR</td></tr>
</table></td></tr></table></body></html>`;
}

async function sendEmail(m: Msg) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: MAIL_FROM, to: [m.to_email], subject: m.subject, text: m.body, html: emailHtml(m),
      ...(REPLY_TO ? { reply_to: REPLY_TO } : {}),
    }),
  });
  if (!r.ok) throw new Error(`Email: ${r.status} ${(await r.text()).slice(0, 160)}`);
}

function e164(phone: string) {
  const d = phone.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) return d;
  if (d.startsWith("0")) return "+44" + d.slice(1);
  if (d.startsWith("44")) return "+" + d;
  return d;
}

async function sendSms(m: Msg) {
  const form = new URLSearchParams({ To: e164(m.to_phone!), From: TW_FROM, Body: m.body });
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TW_SID}/Messages.json`, {
    method: "POST",
    headers: { Authorization: "Basic " + btoa(`${TW_SID}:${TW_TOKEN}`), "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
  if (!r.ok) throw new Error(`SMS: ${r.status} ${(await r.text()).slice(0, 160)}`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const body = await req.json().catch(() => ({}));
  if (body?.action === "status") return json({ email: !!RESEND, sms: SMS_READY, from: RESEND ? MAIL_FROM : null });

  const secret = req.headers.get("x-sirius-secret") ?? "";
  const userAuth = req.headers.get("authorization") ?? "";
  const auth = /^Bearer ey/.test(userAuth) ? userAuth : null;

  let batch: Msg[];
  try {
    batch = await rpc("sirius_messenger_claim", { p_secret: secret || null, p_limit: 40 }, auth);
  } catch (e) {
    return json({ error: String((e as Error).message) }, 401);
  }

  const results: Record<string, unknown>[] = [];
  let sent = 0, manual = 0, failed = 0;
  for (const m of batch) {
    try {
      if (m.is_sample) {
        results.push({ id: m.id, status: "manual", error: "Demo message: never sent automatically" }); manual++;
      } else if (m.to_email && RESEND) {
        await sendEmail(m); results.push({ id: m.id, status: "sent", channel: "email" }); sent++;
      } else if (m.to_phone && SMS_READY) {
        await sendSms(m); results.push({ id: m.id, status: "sent", channel: "sms" }); sent++;
      } else if (m.audience === "team") {
        results.push({ id: m.id, status: "skipped", error: "No email or SMS provider connected" });
      } else {
        results.push({ id: m.id, status: "manual", error: "Ready to send by WhatsApp from the dashboard" }); manual++;
      }
    } catch (e) {
      const retry = (m.attempts ?? 1) < 3;
      results.push({ id: m.id, status: retry ? "queued" : "failed", error: String((e as Error).message) });
      failed++;
    }
  }
  if (results.length) await rpc("sirius_messenger_report", { p_secret: secret || null, p_results: results }, auth);
  return json({ processed: batch.length, sent, manual, failed, email: !!RESEND, sms: SMS_READY });
});
