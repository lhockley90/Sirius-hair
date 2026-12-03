// Private calendar feed for Gemma's phone: /api/calendar/?key=<calendar key from the dashboard>.
// Subscribe once in Apple Calendar or Google Calendar and new bookings appear automatically.
const SB_URL = "https://areugkrecpsgygndplfk.supabase.co";
const SB_KEY = "sb_publishable_FUYkz8NwJzMi-GhKAGAhOw_YgXC3xy2";
const ADDRESS = "Sirius Hair, 9 Arbour View Court, Northampton NN3 8AR";

const icsEscape = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const stamp = (iso) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
// RFC 5545: fold lines longer than 75 octets
const fold = (line) => {
  const out = []; let cur = "";
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > 74) { out.push(cur); cur = " " + ch; } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n");
};

module.exports = async (req, res) => {
  const key = String((req.query && req.query.key) || "");
  if (!/^[a-f0-9]{32,64}$/.test(key)) { res.status(404).send("Not found"); return; }
  let rows;
  try {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/sirius_calendar`, {
      method: "POST",
      headers: { apikey: SB_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_key: key }),
    });
    if (!r.ok) throw new Error(String(r.status));
    rows = await r.json();
  } catch {
    res.status(502).send("Calendar unavailable, try again shortly");
    return;
  }
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AiEngineered//Sirius Hair diary//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:Sirius Hair bookings", "X-WR-TIMEZONE:Europe/London", "REFRESH-INTERVAL;VALUE=DURATION:PT15M", "X-PUBLISHED-TTL:PT15M",
  ];
  const now = stamp(new Date().toISOString());
  for (const a of rows || []) {
    const off = a.status === "time_off";
    const title = off ? a.service : `${a.client} (${a.service})${a.status === "completed" ? " ✓" : ""}`;
    const desc = off ? "Blocked in the Sirius Hair diary" : [`Mobile: ${a.phone || "not given"}`, a.note].filter(Boolean).join("\n");
    lines.push("BEGIN:VEVENT", `UID:${a.id}@sirius-hair`, `DTSTAMP:${now}`, `LAST-MODIFIED:${stamp(a.updated_at)}`,
      `DTSTART:${stamp(a.starts_at)}`, `DTEND:${stamp(a.ends_at)}`,
      fold(`SUMMARY:${icsEscape(title)}`), fold(`DESCRIPTION:${icsEscape(desc)}`),
      off ? "TRANSP:OPAQUE" : fold(`LOCATION:${icsEscape(ADDRESS)}`),
      ...(off ? [] : ["BEGIN:VALARM", "TRIGGER:-PT1H", "ACTION:DISPLAY", "DESCRIPTION:Next client in 1 hour", "END:VALARM"]),
      "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  res.setHeader("Content-Type", "text/calendar; charset=utf-8");
  res.setHeader("Content-Disposition", 'inline; filename="sirius-hair.ics"');
  res.setHeader("Cache-Control", "private, max-age=300");
  res.setHeader("X-Robots-Tag", "noindex");
  res.status(200).send(lines.join("\r\n") + "\r\n");
};
