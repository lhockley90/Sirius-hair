/* Sirius Studio: the salon CRM. Diary, inbox, clients and Sirius Stars, automatic messages, insights, settings.
   Talks straight to Supabase over REST. Every request is checked by row level security, so only
   people on the Sirius team list can read or change anything. */
(() => {
  const C = window.SIRIUS, API = C.supabaseUrl, KEY = C.supabaseKey;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (p) => "£" + ((p || 0) / 100).toFixed((p || 0) % 100 ? 2 : 0);
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const TZ = { timeZone: "Europe/London" };
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const SITE = location.origin;

  /* ---------------- time helpers (always UK time) ---------------- */
  const londonDate = (d = new Date()) => new Date(d).toLocaleDateString("en-CA", TZ);
  const londonTime = (iso) => new Date(iso).toLocaleTimeString("en-GB", { ...TZ, hour: "2-digit", minute: "2-digit", hour12: false });
  const niceTime = (iso) => new Date(iso).toLocaleTimeString("en-GB", { ...TZ, hour: "numeric", minute: "2-digit", hour12: true }).replace(":00", "").replace(" ", "").toLowerCase();
  const niceDay = (iso) => new Date(iso).toLocaleDateString("en-GB", { ...TZ, weekday: "short", day: "numeric", month: "short" });
  const longDay = (ymd) => new Date(ymd + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const addDays = (ymd, n) => new Date(new Date(ymd + "T12:00:00Z").getTime() + n * 864e5).toISOString().slice(0, 10);
  function londonISO(ymd, hm) {
    const [y, m, d] = ymd.split("-").map(Number), [hh, mm] = hm.split(":").map(Number);
    const utc = Date.UTC(y, m - 1, d, hh, mm);
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { ...TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(utc)).map((x) => [x.type, x.value]));
    const asLondon = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute);
    return new Date(utc - (asLondon - utc)).toISOString();
  }
  function ago(ts) {
    const m = Math.round((Date.now() - new Date(ts)) / 60000);
    if (m < 1) return "just now"; if (m < 60) return `${m} min ago`;
    const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
    const d = Math.round(h / 24); if (d === 1) return "yesterday"; if (d < 7) return `${d} days ago`;
    return niceDay(ts);
  }
  const first = (n) => String(n || "").trim().split(/\s+/)[0] || "there";
  const intl = (p) => { const d = String(p || "").replace(/\D/g, ""); return d.startsWith("0") ? "44" + d.slice(1) : d; };
  const wa = (p, t) => `https://wa.me/${intl(p)}?text=${encodeURIComponent(t)}`;
  const sms = (p, t) => `sms:${String(p || "").replace(/\s/g, "")}${isIOS ? "&" : "?"}body=${encodeURIComponent(t)}`;
  const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");

  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 2800);
  }

  /* ---------------- auth (Supabase Auth over REST) ---------------- */
  let session = null;
  try { session = JSON.parse(localStorage.getItem("sirius_admin") || "null"); } catch {}
  const saveSession = (s) => { session = s; try { s ? localStorage.setItem("sirius_admin", JSON.stringify(s)) : localStorage.removeItem("sirius_admin"); } catch {} };

  async function authCall(path, body) {
    const r = await fetch(`${API}/auth/v1/${path}`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error_description || d.msg || d.message || "Sign in failed");
    return d;
  }
  async function refresh() {
    if (!session?.refresh_token) throw new Error("signed out");
    const d = await authCall("token?grant_type=refresh_token", { refresh_token: session.refresh_token });
    saveSession({ access_token: d.access_token, refresh_token: d.refresh_token, expires_at: d.expires_at || Math.floor(Date.now() / 1000) + d.expires_in, email: d.user?.email || session.email });
  }
  async function req(path, { method = "GET", body, prefer } = {}, retry = true) {
    if (!session) throw new Error("signed out");
    if (session.expires_at * 1000 - Date.now() < 90000) await refresh().catch(() => { saveSession(null); showLogin(); throw new Error("signed out"); });
    const headers = { apikey: KEY, Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" };
    if (prefer) headers.Prefer = prefer;
    const r = await fetch(`${API}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (r.status === 401 && retry) { await refresh().catch(() => {}); return req(path, { method, body, prefer }, false); }
    const text = await r.text();
    const data = text ? JSON.parse(text) : null;
    if (!r.ok) throw new Error(friendly(data?.message || `Request failed (${r.status})`));
    return data;
  }
  const friendly = (m) => /sirius_no_double_booking|exclusion/i.test(m) ? "That overlaps another appointment. Pick a different time." : m;
  const db = {
    get: (q) => req(`/rest/v1/${q}`),
    insert: (t, body) => req(`/rest/v1/${t}`, { method: "POST", body, prefer: "return=representation" }),
    update: (t, match, body) => req(`/rest/v1/${t}?${match}`, { method: "PATCH", body, prefer: "return=representation" }),
    remove: (t, match) => req(`/rest/v1/${t}?${match}`, { method: "DELETE" }),
    rpc: (fn, args = {}) => req(`/rest/v1/rpc/${fn}`, { method: "POST", body: args }),
  };

  function showLogin(message) {
    $("#loginView").hidden = false; $("#appView").hidden = true; $("#tabs").hidden = true;
    $("#signOutBtn").hidden = true; $("#refreshBtn").hidden = true;
    if (message) { $("#lMsg").className = "form-msg is-error"; $("#lMsg").textContent = message; }
    setTimeout(() => $("#lEmail").focus(), 50);
  }
  async function enter() {
    let ok = false;
    try { ok = await db.rpc("sirius_is_admin"); } catch {}
    if (!ok) { saveSession(null); return showLogin("This login isn't on the Sirius Hair team list."); }
    $("#loginView").hidden = true; $("#appView").hidden = false; $("#tabs").hidden = false;
    $("#signOutBtn").hidden = false; $("#refreshBtn").hidden = false;
    await load();
    go(location.hash.slice(1) || "today");
  }
  $("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("#lBtn"); btn.disabled = true; $("#lMsg").textContent = "";
    try {
      const d = await authCall("token?grant_type=password", { email: $("#lEmail").value.trim(), password: $("#lPass").value });
      saveSession({ access_token: d.access_token, refresh_token: d.refresh_token, expires_at: d.expires_at || Math.floor(Date.now() / 1000) + d.expires_in, email: d.user?.email });
      $("#lPass").value = "";
      await enter();
    } catch { showLogin("Email or password not recognised."); }
    finally { btn.disabled = false; }
  });
  $("#signOutBtn").addEventListener("click", async () => {
    try { await fetch(`${API}/auth/v1/logout`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${session.access_token}` } }); } catch {}
    saveSession(null); showLogin();
  });
  $("#refreshBtn").addEventListener("click", () => load().then(() => toast("Up to date")));

  /* ---------------- data ---------------- */
  const S = {
    clients: [], requests: [], appts: [], services: [], settings: {}, hours: [], timeoff: [], templates: [], messages: [], clicks: [], admins: [],
    tab: "today", day: londonDate(), reqFilter: "new", cliFilter: "all", msgFilter: "manual", search: "", period: 30, provider: null,
  };
  const client = (id) => S.clients.find((c) => c.id === id);
  const service = (slug) => S.services.find((s) => s.slug === slug);
  const svcName = (slug, fallback) => service(slug)?.name || fallback || "Appointment";

  async function load() {
    const since = new Date(Date.now() - 400 * 864e5).toISOString();
    const [clients, requests, appts, services, settings, hours, timeoff, templates, messages, clicks, admins] = await Promise.all([
      db.get("sirius_clients?select=*&order=created_at.desc&limit=5000"),
      db.get("sirius_requests?select=*&order=created_at.desc&limit=1500"),
      db.get(`sirius_appointments?select=*&starts_at=gte.${since}&order=starts_at&limit=5000`),
      db.get("sirius_services?select=*&order=sort"),
      db.get("sirius_settings?select=*&id=eq.1"),
      db.get("sirius_availability?select=*&order=weekday,start_time"),
      db.get(`sirius_time_off?select=*&ends_at=gte.${new Date(Date.now() - 30 * 864e5).toISOString()}&order=starts_at`),
      db.get("sirius_templates?select=*&order=sort"),
      db.get("sirius_messages?select=*&order=created_at.desc&limit=400"),
      db.get(`sirius_clicks?select=kind,at,utm_source,referrer&at=gte.${since}&limit=20000`),
      db.get("sirius_admins?select=*&order=added_at"),
    ]).catch((e) => { toast("Couldn't load: " + e.message); throw e; });
    Object.assign(S, { clients, requests, appts, services, settings: settings[0] || {}, hours, timeoff, templates, messages, clicks, admins });
    $("#syncTime").textContent = "Updated " + new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    badges();
    render();
  }
  setInterval(() => { if (document.visibilityState === "visible" && session && !$("#appView").hidden && !$("#sheet").open && !document.activeElement?.matches("input, textarea, select")) load().catch(() => {}); }, 60000);

  function badges() {
    const n = S.requests.filter((r) => !r.seen_at).length;
    $("#badgeInbox").hidden = !n; $("#badgeInbox").textContent = n;
    const m = S.messages.filter((x) => x.status === "manual").length;
    $("#badgeMsgs").hidden = !m; $("#badgeMsgs").textContent = m;
    document.title = (n ? `(${n}) ` : "") + "Sirius Studio";
  }

  /* ---------------- navigation ---------------- */
  const VIEWS = { today: renderToday, diary: renderDiary, inbox: renderInbox, clients: renderClients, messages: renderMessages, insights: renderInsights, settings: renderSettings };
  function go(tab) {
    if (!VIEWS[tab]) tab = "today";
    S.tab = tab;
    $$("#tabs button").forEach((b) => { if (b.dataset.tab === tab) { b.setAttribute("aria-current", "page"); b.scrollIntoView({ inline: "center", block: "nearest" }); } else b.removeAttribute("aria-current"); });
    $$(".view").forEach((v) => (v.hidden = v.id !== "v-" + tab));
    history.replaceState(null, "", "#" + tab);
    render();
    scrollTo({ top: 0 });
  }
  $$("#tabs button").forEach((b) => b.addEventListener("click", () => go(b.dataset.tab)));
  const render = () => VIEWS[S.tab]?.();

  /* ---------------- shared bits ---------------- */
  const starsNeeded = () => S.settings.stars_needed || 6;
  const starStr = (n) => { const need = starsNeeded(); return "★".repeat(Math.min(n, need)) + "☆".repeat(Math.max(0, need - n)); };
  const upcomingFor = (cid) => S.appts.filter((a) => a.client_id === cid && a.status === "booked" && new Date(a.starts_at) > Date.now());
  const sourceOf = (r) => {
    if (r.utm_source) return r.utm_source;
    const ref = r.referrer || "";
    if (/instagram/i.test(ref)) return "instagram"; if (/facebook|fb\./i.test(ref)) return "facebook"; if (/tiktok/i.test(ref)) return "tiktok";
    if (/google\./i.test(ref)) return "google"; if (/bing\.|duckduckgo|yahoo/i.test(ref)) return "search"; if (/chatgpt|openai|gemini|perplexity|copilot|claude/i.test(ref)) return "ai-search";
    return ref ? "other website" : "direct";
  };
  const kindLabel = { booking: "Online booking", consultation: "Consultation request", circle: "Sirius Circle", contact: "Message" };
  const statusTag = { booked: "dark", completed: "green", cancelled: "", no_show: "amber" };

  function openSheet(title, html, onMount) {
    $("#sheetTitle").textContent = title;
    $("#sheetBody").innerHTML = html;
    const d = $("#sheet");
    if (!d.open) d.showModal();
    onMount && onMount($("#sheetBody"));
  }
  $("#sheetClose").addEventListener("click", () => $("#sheet").close());
  $("#sheet").addEventListener("click", (e) => { if (e.target.id === "sheet") $("#sheet").close(); });

  async function signedUrls(paths) {
    if (!paths.length) return {};
    try {
      const rows = await req(`/storage/v1/object/sign/sirius-photos`, { method: "POST", body: { expiresIn: 3600, paths } });
      return Object.fromEntries((rows || []).filter((r) => r.signedURL).map((r) => [r.path, `${API}/storage/v1${r.signedURL}`]));
    } catch { return {}; }
  }

  /* ================= TODAY ================= */
  function renderToday() {
    const today = londonDate();
    const todays = S.appts.filter((a) => londonDate(a.starts_at) === today && a.status !== "cancelled");
    const newReq = S.requests.filter((r) => !r.seen_at);
    const manual = S.messages.filter((m) => m.status === "manual");
    const rewards = S.clients.filter((c) => c.stars >= starsNeeded() && !c.is_archived);
    const due = dueToRebook();
    const hour = +new Date().toLocaleString("en-GB", { ...TZ, hour: "2-digit", hour12: false });
    $("#v-today").innerHTML = `
      <div class="view-head"><h1>${hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"}</h1><span class="muted">${longDay(today)}</span></div>
      <div class="kpis">
        <button class="kpi" data-go="diary"><b>${todays.length}</b><span>appointments today</span></button>
        <button class="kpi ${newReq.length ? "alert" : ""}" data-go="inbox"><b>${newReq.length}</b><span>new in the inbox</span></button>
        <button class="kpi ${manual.length ? "alert" : ""}" data-go="messages"><b>${manual.length}</b><span>messages to send</span></button>
        <button class="kpi" data-go="clients" data-filter="rewards"><b>${rewards.length}</b><span>rewards ready</span></button>
        <button class="kpi" data-go="clients" data-filter="rebook"><b>${due.length}</b><span>due to rebook</span></button>
      </div>
      <div class="cols">
        <div class="card"><h2>Today's diary</h2>${todays.length ? `<div class="agenda">${todays.map(apptRow).join("")}</div>` : `<p class="muted">Nothing booked today.</p>`}
          <button class="btn btn-sm btn-light" type="button" id="tAdd">Add appointment</button></div>
        <div class="card"><h2>Latest in the inbox</h2>${newReq.length ? `<div class="list">${newReq.slice(0, 4).map(reqMini).join("")}</div>` : `<p class="muted">All caught up.</p>`}
          <button class="btn btn-sm btn-light" type="button" data-go="inbox">Open inbox</button></div>
      </div>
      ${S.clients.some((c) => c.is_sample) ? `<p class="small muted">Demo data is loaded. Remove it in Settings before going live.</p>` : ""}`;
    wireCommon($("#v-today"));
    $("#tAdd").addEventListener("click", () => apptForm({ date: today }));
  }
  function wireCommon(root) {
    $$("[data-go]", root).forEach((b) => b.addEventListener("click", () => { if (b.dataset.filter) S.cliFilter = b.dataset.filter; go(b.dataset.go); }));
    $$("[data-appt]", root).forEach((b) => b.addEventListener("click", () => openAppt(b.dataset.appt)));
    $$("[data-client]", root).forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); openClient(b.dataset.client); }));
  }
  function apptRow(a) {
    const c = client(a.client_id);
    return `<div class="slot-row"><time>${niceTime(a.starts_at)}<small>${niceTime(a.ends_at)}</small></time>
      <button class="appt-card ${a.status}" type="button" data-appt="${a.id}">
        <span class="item-top"><b>${esc(c?.full_name || "Client")}</b><span class="tag ${statusTag[a.status] || ""}">${a.status.replace("_", "-")}</span></span>
        <span class="muted small">${esc(svcName(a.service_slug, a.title))}${a.source === "online" ? ", booked online" : ""}${c && c.stars >= starsNeeded() ? ", reward ready" : ""}</span>
      </button></div>`;
  }
  function reqMini(r) {
    const c = client(r.client_id);
    return `<button class="appt-card" type="button" data-go="inbox"><span class="item-top"><b>${esc(c?.full_name || "Someone")}</b><span class="small muted">${ago(r.created_at)}</span></span><span class="small muted">${kindLabel[r.kind]}${r.service_slug ? `: ${esc(svcName(r.service_slug))}` : ""}</span></button>`;
  }
  function dueToRebook() {
    const lim = addDays(londonDate(), 7);
    return S.clients.filter((c) => c.next_due && c.next_due <= lim && c.status !== "archived" && !upcomingFor(c.id).length);
  }

  /* ================= DIARY ================= */
  function renderDiary() {
    const day = S.day, start = addDays(day, -((new Date(day + "T12:00:00Z").getUTCDay() + 6) % 7));
    const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    const onDay = (d) => S.appts.filter((a) => londonDate(a.starts_at) === d && a.status !== "cancelled");
    const offDay = (d) => S.timeoff.filter((t) => londonDate(t.starts_at) <= d && londonDate(t.ends_at) >= d);
    const items = [...onDay(day).map((a) => ({ at: a.starts_at, html: apptRow(a) })),
      ...offDay(day).map((t) => ({ at: t.starts_at, html: `<div class="slot-row"><time>${niceTime(t.starts_at)}<small>${niceTime(t.ends_at)}</small></time><button class="appt-card off" type="button" data-off="${t.id}"><b>${esc(t.note || "Time off")}</b><span class="small muted">Blocked. Tap to remove.</span></button></div>` }))]
      .sort((a, b) => a.at.localeCompare(b.at));
    const feed = `${SITE}/api/calendar/?key=${S.settings.calendar_key}`;
    $("#v-diary").innerHTML = `
      <div class="view-head"><h1>Diary</h1><div class="actions"><button class="btn btn-sm" type="button" id="dAdd">Add appointment</button><button class="btn btn-sm btn-light" type="button" id="dOff">Block time off</button></div></div>
      <div class="cols">
        <div class="card">
          <div class="daybar"><h2>${longDay(day)}</h2>
            <button class="icon-btn" type="button" id="dPrev" aria-label="Previous week">‹</button>
            <button class="btn btn-sm btn-light" type="button" id="dToday">Today</button>
            <button class="icon-btn" type="button" id="dNext" aria-label="Next week">›</button></div>
          <div class="weekstrip">${week.map((d) => `<button type="button" data-day="${d}" aria-pressed="${d === day}"><small>${new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short" })}</small><b>${+d.slice(8)}</b><i>${onDay(d).length || ""}</i></button>`).join("")}</div>
          <div class="agenda">${items.length ? items.map((i) => i.html).join("") : `<p class="muted">Nothing in the diary. ${hoursFor(day)}</p>`}</div>
        </div>
        <div class="card feed-box">
          <h2>Bookings on your phone</h2>
          <p class="small muted">Subscribe once and every booking appears in your phone's calendar automatically (Apple updates every 15 minutes or so; Google can take a few hours).</p>
          <a class="btn btn-sm" href="${feed.replace(/^https?:/, "webcal:")}">Add to iPhone calendar</a>
          <button class="btn btn-sm btn-light" type="button" id="dCopy">Copy link for Google Calendar</button>
          <p class="small muted">Google Calendar on a computer: Other calendars, +, From URL, paste the link.</p>
          <details><summary class="small link" style="cursor:pointer">Show link</summary><p class="feed-url">${esc(feed)}</p>
            <button class="btn btn-sm btn-light" type="button" id="dReset">Make a new private link</button></details>
        </div>
      </div>`;
    const root = $("#v-diary"); wireCommon(root);
    $$("[data-day]", root).forEach((b) => b.addEventListener("click", () => { S.day = b.dataset.day; renderDiary(); }));
    $("#dPrev").addEventListener("click", () => { S.day = addDays(S.day, -7); renderDiary(); });
    $("#dNext").addEventListener("click", () => { S.day = addDays(S.day, 7); renderDiary(); });
    $("#dToday").addEventListener("click", () => { S.day = londonDate(); renderDiary(); });
    $("#dAdd").addEventListener("click", () => apptForm({ date: S.day }));
    $("#dOff").addEventListener("click", timeOffForm);
    $("#dCopy").addEventListener("click", () => navigator.clipboard.writeText(feed).then(() => toast("Link copied")));
    $("#dReset").addEventListener("click", async () => {
      if (!confirm("Make a new link? Calendars using the old link will stop updating.")) return;
      await db.update("sirius_settings", "id=eq.1", { calendar_key: hex(16) }); await load(); toast("New link made. Subscribe again with it.");
    });
    $$("[data-off]", root).forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Remove this blocked time?")) return;
      await db.remove("sirius_time_off", `id=eq.${b.dataset.off}`); await load(); toast("Time off removed");
    }));
  }
  function hoursFor(ymd) {
    const w = new Date(ymd + "T12:00:00Z").getUTCDay();
    const h = S.hours.filter((x) => x.weekday === w);
    return h.length ? `Open ${h.map((x) => `${x.start_time.slice(0, 5)} to ${x.end_time.slice(0, 5)}`).join(" and ")} for online booking.` : "Closed for online booking.";
  }

  function apptForm(pre = {}) {
    const c = pre.client_id ? client(pre.client_id) : null;
    openSheet(pre.id ? "Move appointment" : "Add appointment", `
      <form id="apForm" class="fieldset" novalidate>
        ${pre.id ? "" : `<div class="field"><label class="label" for="apClient">Client</label>
          <input id="apClient" list="apClients" placeholder="Start typing a name, or a new client's name" value="${esc(c?.full_name || "")}" autocomplete="off">
          <datalist id="apClients">${S.clients.slice(0, 2000).map((x) => `<option value="${esc(x.full_name)}">${esc(x.phone || x.email || "")}</option>`).join("")}</datalist></div>
          <div class="field" id="apNewPhoneWrap" hidden><label class="label" for="apPhone">New client's mobile</label><input id="apPhone" type="tel"></div>`}
        <div class="field"><label class="label" for="apSvc">Service</label><select id="apSvc">${S.services.filter((s) => s.active).map((s) => `<option value="${s.slug}" ${s.slug === pre.service ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></div>
        <div class="grid-2">
          <div class="field"><label class="label" for="apDate">Date</label><input id="apDate" type="date" value="${pre.date || londonDate()}"></div>
          <div class="field"><label class="label" for="apTime">Start time</label><input id="apTime" type="time" step="300" value="${pre.time || "10:00"}"></div>
        </div>
        <div class="grid-2">
          <div class="field"><label class="label" for="apDur">Length (minutes)</label><input id="apDur" type="number" min="5" step="5"></div>
          <div class="field"><label class="label" for="apPrice">Price (£)</label><input id="apPrice" type="number" min="0" step="0.5"></div>
        </div>
        <div class="field"><label class="label" for="apNote">Note</label><input id="apNote" maxlength="600" value="${esc(pre.note || "")}"></div>
        <p class="small muted">The client gets a confirmation and a reminder automatically.</p>
        <p class="form-msg" id="apMsg" role="alert"></p>
        <button class="btn" type="submit">${pre.id ? "Save new time" : "Add to diary"}</button>
      </form>`, (root) => {
      const svcSel = $("#apSvc", root), dur = $("#apDur", root), price = $("#apPrice", root);
      const fill = () => { const s = service(svcSel.value); dur.value = pre.dur || s?.duration_mins || 60; price.value = pre.price != null ? pre.price / 100 : s?.from_pence != null ? s.from_pence / 100 : ""; };
      fill(); svcSel.addEventListener("change", () => { pre.dur = null; pre.price = null; fill(); });
      const nameIn = $("#apClient", root);
      if (nameIn) nameIn.addEventListener("input", () => { $("#apNewPhoneWrap", root).hidden = !nameIn.value.trim() || S.clients.some((x) => x.full_name === nameIn.value.trim()); });
      $("#apForm", root).addEventListener("submit", async (e) => {
        e.preventDefault();
        const out = $("#apMsg", root); out.className = "form-msg is-error"; out.textContent = "";
        try {
          const startISO = londonISO($("#apDate", root).value, $("#apTime", root).value);
          const mins = Math.max(5, +dur.value || 60);
          const endISO = new Date(new Date(startISO).getTime() + mins * 60000).toISOString();
          const blocks = new Date(new Date(endISO).getTime() + (S.settings.buffer_mins || 0) * 60000).toISOString();
          const body = { service_slug: svcSel.value, starts_at: startISO, ends_at: endISO, blocks_until: blocks, price_pence: price.value === "" ? null : Math.round(+price.value * 100), note: $("#apNote", root).value || null };
          if (pre.id) {
            await db.update("sirius_appointments", `id=eq.${pre.id}`, body);
          } else {
            const nm = nameIn.value.trim();
            if (nm.length < 2) { out.textContent = "Add the client's name."; return; }
            let cl = S.clients.find((x) => x.full_name === nm);
            if (!cl) {
              const ph = $("#apPhone", root).value.trim();
              [cl] = await db.insert("sirius_clients", { full_name: nm, phone: ph ? ph.replace(/[^\d+]/g, "").replace(/^\+44/, "0") : null, source: "manual" });
            }
            await db.insert("sirius_appointments", { ...body, client_id: cl.id, source: "manual" });
          }
          $("#sheet").close(); await load(); toast(pre.id ? "Appointment moved" : "Added to the diary");
        } catch (ex) { out.textContent = ex.message; }
      });
    });
  }

  function timeOffForm() {
    openSheet("Block time off", `
      <form id="toForm" class="fieldset" novalidate>
        <div class="grid-2"><div class="field"><label class="label" for="toD1">From</label><input id="toD1" type="date" value="${S.day}"></div><div class="field"><label class="label" for="toT1">Time</label><input id="toT1" type="time" value="09:00"></div></div>
        <div class="grid-2"><div class="field"><label class="label" for="toD2">Until</label><input id="toD2" type="date" value="${S.day}"></div><div class="field"><label class="label" for="toT2">Time</label><input id="toT2" type="time" value="18:00"></div></div>
        <div class="field"><label class="label" for="toNote">Reason (only you see this)</label><input id="toNote" maxlength="120" placeholder="Holiday, training, school run"></div>
        <p class="form-msg is-error" id="toMsg"></p>
        <button class="btn" type="submit">Block this time</button>
      </form>`, (root) => $("#toForm", root).addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const a = londonISO($("#toD1", root).value, $("#toT1", root).value), b = londonISO($("#toD2", root).value, $("#toT2", root).value);
        if (b <= a) { $("#toMsg", root).textContent = "The end needs to be after the start."; return; }
        await db.insert("sirius_time_off", { starts_at: a, ends_at: b, note: $("#toNote", root).value || null });
        $("#sheet").close(); await load(); toast("Time blocked. Online booking won't offer it.");
      } catch (ex) { $("#toMsg", root).textContent = ex.message; }
    }));
  }

  function openAppt(id) {
    const a = S.appts.find((x) => x.id === id); if (!a) return;
    const c = client(a.client_id), r = S.requests.find((x) => x.id === a.request_id);
    const when = `${niceDay(a.starts_at)} at ${niceTime(a.starts_at)}`;
    const svc = svcName(a.service_slug, a.title);
    const confirmText = `Hi ${first(c?.full_name)}, it's Gemma from Sirius Hair. Just confirming your ${svc} on ${when}. See you then!`;
    openSheet(svc, `
      <div class="item-top"><b>${esc(c?.full_name || "")}</b><span class="tag ${statusTag[a.status] || ""}">${a.status.replace("_", "-")}</span></div>
      <p>${when} to ${niceTime(a.ends_at)}${a.price_pence != null ? `, ${money(a.price_pence)}` : ""}</p>
      ${r ? `<div class="meta-row">${r.new_client ? `<span class="tag rose">New client</span>` : ""}${r.hair_length ? `<span class="tag">${esc(r.hair_length)} hair</span>` : ""}${(r.hair_history || []).map((h) => `<span class="tag amber">${esc(h)}</span>`).join("")}</div>${r.goal ? `<p><b>Wants:</b> ${esc(r.goal)}</p>` : ""}${r.message ? `<p><b>Note:</b> ${esc(r.message)}</p>` : ""}<div class="thumbs" id="apPhotos"></div>` : ""}
      ${a.note ? `<p class="muted">${esc(a.note)}</p>` : ""}
      ${a.status === "booked" ? `
        <div class="field"><label class="label" for="apPaid">Paid today (£)</label><input id="apPaid" type="number" step="0.5" min="0" value="${a.price_pence != null ? a.price_pence / 100 : ""}"></div>
        <div class="actions"><button class="btn" type="button" id="apDone">Complete visit (+1 star)</button>
        <button class="btn btn-light" type="button" id="apMove">Move</button>
        <button class="btn btn-light" type="button" id="apNoShow">No-show</button>
        <button class="btn btn-light" type="button" id="apCancel">Cancel</button></div>` : ""}
      <div class="actions">
        ${c?.phone ? `<a class="btn btn-ghost" href="${wa(c.phone, confirmText)}" target="_blank" rel="noopener">WhatsApp</a><a class="btn btn-ghost" href="tel:${esc(c.phone)}">Call</a>` : ""}
        <button class="btn btn-ghost" type="button" data-client="${a.client_id}">Client record</button>
      </div>`, async (root) => {
      wireCommon(root);
      if (r?.photos?.length) { const urls = await signedUrls(r.photos); $("#apPhotos", root).innerHTML = r.photos.map((p) => urls[p] ? `<a href="${urls[p]}" target="_blank" rel="noopener"><img src="${urls[p]}" alt="Client photo"></a>` : "").join(""); }
      const set = async (status, extra = {}) => { await db.update("sirius_appointments", `id=eq.${a.id}`, { status, ...extra }); $("#sheet").close(); await load(); };
      $("#apDone", root)?.addEventListener("click", async () => { const v = $("#apPaid", root).value; await set("completed", { price_pence: v === "" ? a.price_pence : Math.round(+v * 100) }); toast(`Visit complete. ${first(c?.full_name)} earned a star.`); });
      $("#apNoShow", root)?.addEventListener("click", async () => { if (confirm("Mark as a no-show?")) { await set("no_show"); toast("Marked as no-show"); } });
      $("#apCancel", root)?.addEventListener("click", async () => { if (confirm("Cancel this appointment? The client is told automatically and the time opens up again.")) { await set("cancelled"); toast("Cancelled"); } });
      $("#apMove", root)?.addEventListener("click", () => apptForm({ id: a.id, service: a.service_slug, date: londonDate(a.starts_at), time: londonTime(a.starts_at), dur: Math.round((new Date(a.ends_at) - new Date(a.starts_at)) / 60000), price: a.price_pence, note: a.note }));
    });
  }

  /* ================= INBOX ================= */
  function renderInbox() {
    const f = S.reqFilter;
    let rows = S.requests;
    if (f === "new") rows = rows.filter((r) => !r.seen_at);
    if (f === "booking") rows = rows.filter((r) => r.kind === "booking");
    if (f === "consultation") rows = rows.filter((r) => r.kind === "consultation" || r.kind === "contact");
    if (f === "circle") rows = rows.filter((r) => r.kind === "circle");
    const n = S.requests.filter((r) => !r.seen_at).length;
    $("#v-inbox").innerHTML = `
      <div class="view-head"><h1>Inbox</h1>${n ? `<button class="btn btn-sm btn-light" type="button" id="iAll">Mark all as seen</button>` : ""}</div>
      <div class="filters-row">${[["new", `New (${n})`], ["booking", "Online bookings"], ["consultation", "Requests"], ["circle", "Sirius Circle"], ["all", "Everything"]].map(([k, l]) => `<button class="chip-btn" type="button" data-f="${k}" aria-pressed="${k === f}">${l}</button>`).join("")}</div>
      <div class="list">${rows.length ? rows.slice(0, 150).map(reqCard).join("") : `<div class="empty">${f === "new" ? "All caught up. New bookings and requests from the website land here." : "Nothing here yet."}</div>`}</div>`;
    const root = $("#v-inbox"); wireCommon(root);
    $$("[data-f]", root).forEach((b) => b.addEventListener("click", () => { S.reqFilter = b.dataset.f; renderInbox(); }));
    $("#iAll", root)?.addEventListener("click", async () => { await db.update("sirius_requests", "seen_at=is.null", { seen_at: new Date().toISOString() }); await load(); toast("Inbox cleared"); });
    $$("[data-seen]", root).forEach((b) => b.addEventListener("click", async () => { await db.update("sirius_requests", `id=eq.${b.dataset.seen}`, { seen_at: new Date().toISOString() }); await load(); }));
    $$("[data-bookin]", root).forEach((b) => b.addEventListener("click", () => { const r = S.requests.find((x) => x.id === b.dataset.bookin); apptForm({ client_id: r.client_id, service: r.service_slug, date: r.preferred_date || londonDate() }); }));
    const photoReqs = rows.slice(0, 150).filter((r) => r.photos?.length);
    signedUrls(photoReqs.flatMap((r) => r.photos)).then((urls) => photoReqs.forEach((r) => {
      const box = $(`[data-photos="${r.id}"]`, root);
      if (box) box.innerHTML = r.photos.map((p) => urls[p] ? `<a href="${urls[p]}" target="_blank" rel="noopener"><img src="${urls[p]}" alt="Photo from ${esc(client(r.client_id)?.full_name || "client")}"></a>` : "").join("");
    }));
  }
  function reqCard(r) {
    const c = client(r.client_id) || {};
    const appt = S.appts.find((a) => a.request_id === r.id);
    const svc = r.service_slug ? svcName(r.service_slug) : "";
    const when = appt ? `${niceDay(appt.starts_at)} at ${niceTime(appt.starts_at)}` : r.preferred_date ? `prefers ${niceDay(r.preferred_date + "T12:00:00Z")}${r.preferred_time && r.preferred_time !== "any" ? `, ${r.preferred_time}` : ""}` : "";
    const reply = r.kind === "booking"
      ? `Hi ${first(c.full_name)}, it's Gemma from Sirius Hair. Thanks for booking your ${svc} on ${when}. Can't wait to see you!`
      : r.kind === "circle" ? `Hi ${first(c.full_name)}, it's Gemma from Sirius Hair. Welcome to the Sirius Circle! Here's your Sirius Stars card: ${SITE}/card/?c=${c.card_token}`
      : `Hi ${first(c.full_name)}, it's Gemma from Sirius Hair. Thanks for your ${svc ? svc.toLowerCase() + " " : ""}request. When would suit you for a consultation?`;
    return `<article class="item ${r.seen_at ? "" : "new"}">
      <div class="item-top"><b>${esc(c.full_name || "Unknown")}</b><span class="small muted">${ago(r.created_at)}</span></div>
      <div class="meta-row"><span class="tag ${r.kind === "booking" ? "dark" : "rose"}">${kindLabel[r.kind]}</span>${svc ? `<span class="tag">${esc(svc)}</span>` : ""}${when ? `<span class="tag">${esc(when)}</span>` : ""}${r.new_client ? `<span class="tag rose">New client</span>` : ""}${r.hair_length ? `<span class="tag">${esc(r.hair_length)} hair</span>` : ""}${(r.hair_history || []).map((h) => `<span class="tag amber">${esc(h)}</span>`).join("")}<span class="tag">from ${esc(sourceOf(r))}</span>${c.referred_by ? `<span class="tag green">referred</span>` : ""}</div>
      ${r.goal ? `<p><b>Wants:</b> ${esc(r.goal)}</p>` : ""}${r.message ? `<p><b>Message:</b> ${esc(r.message)}</p>` : ""}
      ${r.photos?.length ? `<div class="thumbs" data-photos="${r.id}"></div>` : ""}
      <p class="small muted">${esc(c.phone || "")}${c.phone && c.email ? ", " : ""}${esc(c.email || "")}</p>
      <div class="actions">
        ${c.phone ? `<a class="btn btn-sm" href="${wa(c.phone, reply)}" target="_blank" rel="noopener">WhatsApp</a><a class="btn btn-sm btn-light" href="tel:${esc(c.phone)}">Call</a>` : ""}
        ${c.email ? `<a class="btn btn-sm btn-light" href="mailto:${esc(c.email)}?subject=${encodeURIComponent("Sirius Hair")}&body=${encodeURIComponent(reply)}">Email</a>` : ""}
        ${!appt && r.kind !== "circle" ? `<button class="btn btn-sm btn-light" type="button" data-bookin="${r.id}">Book in</button>` : ""}
        ${appt ? `<button class="btn btn-sm btn-light" type="button" data-appt="${appt.id}">Appointment</button>` : ""}
        <button class="btn btn-sm btn-light" type="button" data-client="${r.client_id}">Client</button>
        ${r.seen_at ? "" : `<button class="btn btn-sm btn-ghost" type="button" data-seen="${r.id}">Mark seen</button>`}
      </div></article>`;
  }

  /* ================= CLIENTS ================= */
  function filteredClients() {
    const f = S.cliFilter, q = S.search.toLowerCase().trim(), m = new Date().getMonth() + 1;
    let rows = S.clients;
    if (f === "circle") rows = rows.filter((c) => c.marketing_opt_in);
    if (f === "rewards") rows = rows.filter((c) => c.stars >= starsNeeded());
    if (f === "rebook") rows = dueToRebook();
    if (f === "birthdays") rows = rows.filter((c) => c.birthday_month === m);
    if (f === "lapsed") rows = rows.filter((c) => c.status === "lapsed");
    if (f === "regulars") rows = rows.filter((c) => c.visits >= 3);
    if (q) rows = rows.filter((c) => `${c.full_name} ${c.phone || ""} ${c.email || ""} ${c.referral_code || ""} ${(c.tags || []).join(" ")}`.toLowerCase().includes(q));
    return rows;
  }
  function renderClients() {
    const rows = filteredClients();
    $("#v-clients").innerHTML = `
      <div class="view-head"><h1>Clients <span class="muted" style="font-size:1rem">${S.clients.length}</span></h1>
        <div class="actions"><button class="btn btn-sm" type="button" id="cNew">Add client</button><button class="btn btn-sm btn-light" type="button" id="cCsv">Export CSV</button></div></div>
      <div class="filters-row"><input class="search" id="cSearch" type="search" placeholder="Search name, mobile, email or code" value="${esc(S.search)}">
        ${[["all", "All"], ["rewards", "Rewards ready"], ["rebook", "Due to rebook"], ["birthdays", `${MONTHS[new Date().getMonth()]} birthdays`], ["circle", "Sirius Circle"], ["regulars", "Regulars"], ["lapsed", "Lapsed"]].map(([k, l]) => `<button class="chip-btn" type="button" data-f="${k}" aria-pressed="${k === S.cliFilter}">${l}</button>`).join("")}</div>
      <div class="list">${rows.length ? rows.slice(0, 300).map((c) => `
        <button class="client-row" type="button" data-client="${c.id}">
          <span><b>${esc(c.full_name)}</b>${c.is_sample ? ` <span class="tag">demo</span>` : ""}<br><span class="sub">${esc(c.phone || c.email || "")}${c.last_visit ? `, last visit ${niceDay(c.last_visit + "T12:00:00Z")}` : `, ${c.status}`}${c.next_due ? `, due ${niceDay(c.next_due + "T12:00:00Z")}` : ""}</span></span>
          <span class="stars-mini" title="${c.stars} stars">${starStr(c.stars)}</span>
        </button>`).join("") : `<div class="empty">No clients match.</div>`}</div>`;
    const root = $("#v-clients"); wireCommon(root);
    $$("[data-f]", root).forEach((b) => b.addEventListener("click", () => { S.cliFilter = b.dataset.f; renderClients(); }));
    const s = $("#cSearch", root);
    s.addEventListener("input", () => { S.search = s.value; const pos = s.selectionStart; renderClients(); const n = $("#cSearch"); n.focus(); n.setSelectionRange(pos, pos); });
    $("#cNew", root).addEventListener("click", () => clientForm());
    $("#cCsv", root).addEventListener("click", exportCsv);
  }
  function exportCsv() {
    const cols = ["full_name", "phone", "email", "status", "visits", "stars", "stars_lifetime", "spend_pence", "last_visit", "next_due", "marketing_opt_in", "birthday_month", "first_touch", "referral_code", "created_at"];
    const rows = filteredClients().filter((c) => !c.is_sample);
    const csv = [cols.join(","), ...rows.map((c) => cols.map((k) => `"${String(c[k] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `sirius-clients-${londonDate()}.csv`; a.click();
  }
  function clientForm() {
    openSheet("Add client", `<form id="ncForm" class="fieldset" novalidate>
      <div class="field"><label class="label" for="ncName">Full name</label><input id="ncName" maxlength="80"></div>
      <div class="grid-2"><div class="field"><label class="label" for="ncPhone">Mobile</label><input id="ncPhone" type="tel"></div><div class="field"><label class="label" for="ncEmail">Email</label><input id="ncEmail" type="email"></div></div>
      <label class="check"><input type="checkbox" id="ncOpt"><span>They've agreed to receive offers (Sirius Circle)</span></label>
      <p class="form-msg is-error" id="ncMsg"></p><button class="btn" type="submit">Add client</button></form>`, (root) => $("#ncForm", root).addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const name = $("#ncName", root).value.trim(); if (name.length < 2) { $("#ncMsg", root).textContent = "Add a name."; return; }
        const opt = $("#ncOpt", root).checked;
        const [c] = await db.insert("sirius_clients", { full_name: name, phone: $("#ncPhone", root).value.replace(/[^\d+]/g, "").replace(/^\+44/, "0") || null, email: $("#ncEmail", root).value.trim().toLowerCase() || null, source: "manual", status: "client", marketing_opt_in: opt, opt_in_at: opt ? new Date().toISOString() : null });
        await load(); openClient(c.id); toast("Client added");
      } catch (ex) { $("#ncMsg", root).textContent = ex.message; }
    }));
  }

  async function openClient(id) {
    const c = client(id); if (!c) return;
    const card = `${SITE}/card/?c=${c.card_token}`;
    const appts = S.appts.filter((a) => a.client_id === id);
    const up = upcomingFor(id);
    const ready = c.stars >= starsNeeded();
    const cardMsg = `Hi ${first(c.full_name)}, it's Gemma from Sirius Hair. Here's your Sirius Stars card with your stars, bookings and your friend code ${c.referral_code}: ${card}`;
    const rebookMsg = `Hi ${first(c.full_name)}, it's Gemma from Sirius Hair. You're about due a refresh. Book a time that suits here: ${SITE}/#book`;
    openSheet(c.full_name, `
      <div class="stat-grid"><div><b>${c.stars}</b><span>stars now</span></div><div><b>${c.visits}</b><span>visits</span></div><div><b>${money(c.spend_pence)}</b><span>spent</span></div><div><b>${c.last_visit ? niceDay(c.last_visit + "T12:00:00Z") : "None"}</b><span>last visit</span></div></div>
      <div class="meta-row"><span class="stars-mini">${starStr(c.stars)}</span>${ready ? `<span class="tag green">Reward ready</span>` : ""}${c.marketing_opt_in ? `<span class="tag rose">Sirius Circle</span>` : ""}<span class="tag">code ${esc(c.referral_code || "")}</span>${c.first_touch ? `<span class="tag">found you via ${esc(c.first_touch)}</span>` : ""}</div>
      <div class="actions">
        ${c.phone ? `<a class="btn btn-sm" href="${wa(c.phone, cardMsg)}" target="_blank" rel="noopener">Send card on WhatsApp</a><a class="btn btn-sm btn-light" href="${wa(c.phone, rebookMsg)}" target="_blank" rel="noopener">Rebook nudge</a><a class="btn btn-sm btn-light" href="tel:${esc(c.phone)}">Call</a>` : ""}
        ${c.email ? `<a class="btn btn-sm btn-light" href="mailto:${esc(c.email)}">Email</a>` : ""}
        <button class="btn btn-sm btn-light" type="button" id="clBook">Book in</button>
        ${ready ? `<button class="btn btn-sm" type="button" id="clRedeem">Redeem reward</button>` : ""}
        <button class="btn btn-sm btn-ghost" type="button" id="clStar">+1 star</button>
      </div>
      ${up.length ? `<div class="card"><h2>Coming up</h2>${up.map((a) => `<button class="appt-card" type="button" data-appt="${a.id}"><b>${esc(svcName(a.service_slug, a.title))}</b><span class="small muted">${niceDay(a.starts_at)} at ${niceTime(a.starts_at)}</span></button>`).join("")}</div>` : ""}
      <form class="fieldset" id="clForm">
        <div class="grid-2">
          <div class="field"><label class="label" for="clName">Name</label><input id="clName" value="${esc(c.full_name)}" maxlength="80"></div>
          <div class="field"><label class="label" for="clStatus">Status</label><select id="clStatus">${["new", "contacted", "booked", "client", "regular", "lapsed", "archived"].map((s) => `<option ${s === c.status ? "selected" : ""}>${s}</option>`).join("")}</select></div>
          <div class="field"><label class="label" for="clPhone">Mobile</label><input id="clPhone" type="tel" value="${esc(c.phone || "")}"></div>
          <div class="field"><label class="label" for="clEmail">Email</label><input id="clEmail" type="email" value="${esc(c.email || "")}"></div>
          <div class="field"><label class="label" for="clBday">Birthday month</label><select id="clBday"><option value="">Not given</option>${MONTHS.map((m, i) => `<option value="${i + 1}" ${c.birthday_month === i + 1 ? "selected" : ""}>${m}</option>`).join("")}</select></div>
          <div class="field"><label class="label" for="clPatch">Skin test done on</label><input id="clPatch" type="date" value="${c.patch_test_on || ""}"></div>
          <div class="field"><label class="label" for="clDue">Due to rebook</label><input id="clDue" type="date" value="${c.next_due || ""}"></div>
          <div class="field"><label class="label" for="clTags">Tags</label><input id="clTags" value="${esc((c.tags || []).join(", "))}" placeholder="extensions, blonde, VIP"></div>
        </div>
        <div class="field"><label class="label" for="clColour">Colour card (formulas, extension details)</label><textarea id="clColour" maxlength="2000" placeholder="e.g. Roots 7/1 + 7/0 20vol 30 mins. Toner 9/12. 20in tapes, shade 60/8">${esc(c.colour_card || "")}</textarea></div>
        <div class="field"><label class="label" for="clNotes">Notes</label><textarea id="clNotes" maxlength="4000">${esc(c.notes || "")}</textarea></div>
        <label class="check"><input type="checkbox" id="clOpt" ${c.marketing_opt_in ? "checked" : ""}><span>In the Sirius Circle (agreed to offers, birthday and rebook messages)</span></label>
        <div class="actions"><button class="btn" type="submit">Save</button><button class="btn btn-ghost" type="button" id="clCopy">Copy card link</button></div>
      </form>
      <div class="card"><h2>Timeline</h2>
        <form id="noteForm" style="display:flex;gap:8px"><input class="mini" id="noteText" placeholder="Add a note" maxlength="500"><button class="btn btn-sm" type="submit">Add</button></form>
        <div class="timeline" id="clTimeline"><div>Loading…</div></div></div>
      <button class="link small" type="button" id="clDelete" style="background:none;border:0;justify-self:start;cursor:pointer">Delete this client and their history</button>`, async (root) => {
      wireCommon(root);
      $("#clBook", root).addEventListener("click", () => apptForm({ client_id: id }));
      $("#clCopy", root).addEventListener("click", () => navigator.clipboard.writeText(card).then(() => toast("Card link copied")));
      $("#clRedeem", root)?.addEventListener("click", async () => { if (!confirm(`Redeem "${S.settings.reward_text}" for ${first(c.full_name)}? This uses ${starsNeeded()} stars.`)) return; try { await db.rpc("sirius_redeem", { p_client: id }); await load(); openClient(id); toast("Reward redeemed"); } catch (e) { toast(e.message); } });
      $("#clStar", root).addEventListener("click", async () => { await db.update("sirius_clients", `id=eq.${id}`, { stars: c.stars + 1, stars_lifetime: c.stars_lifetime + 1 }); await db.insert("sirius_events", { client_id: id, kind: "note", body: "Bonus star added by hand", by_email: session.email }); await load(); openClient(id); toast("Star added"); });
      $("#clDelete", root).addEventListener("click", async () => { if (!confirm(`Delete ${c.full_name} and everything about them? This can't be undone.`)) return; await db.remove("sirius_clients", `id=eq.${id}`); $("#sheet").close(); await load(); toast("Client deleted"); });
      $("#clForm", root).addEventListener("submit", async (e) => {
        e.preventDefault();
        const opt = $("#clOpt", root).checked;
        try {
          await db.update("sirius_clients", `id=eq.${id}`, {
            full_name: $("#clName", root).value.trim(), status: $("#clStatus", root).value,
            phone: $("#clPhone", root).value.replace(/[^\d+]/g, "").replace(/^\+44/, "0") || null, email: $("#clEmail", root).value.trim().toLowerCase() || null,
            birthday_month: $("#clBday", root).value ? +$("#clBday", root).value : null, patch_test_on: $("#clPatch", root).value || null, next_due: $("#clDue", root).value || null,
            tags: $("#clTags", root).value.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 12),
            colour_card: $("#clColour", root).value || null, notes: $("#clNotes", root).value || null,
            marketing_opt_in: opt, opt_in_at: opt && !c.marketing_opt_in ? new Date().toISOString() : c.opt_in_at,
          });
          await load(); toast("Saved");
        } catch (ex) { toast(ex.message); }
      });
      $("#noteForm", root).addEventListener("submit", async (e) => { e.preventDefault(); const t = $("#noteText", root).value.trim(); if (!t) return; await db.insert("sirius_events", { client_id: id, kind: "note", body: t, by_email: session.email }); $("#noteText", root).value = ""; timeline(); });
      async function timeline() {
        const ev = await db.get(`sirius_events?select=*&client_id=eq.${id}&order=at.desc&limit=100`).catch(() => []);
        const items = [
          ...ev.map((e) => ({ at: e.at, cls: e.kind === "visit" ? "visit" : "", text: `${e.kind === "visit" ? "Visit: " : ""}${esc(e.body || e.kind)}${e.amount_pence ? `, ${money(e.amount_pence)}` : ""}` })),
          ...S.requests.filter((r) => r.client_id === id).map((r) => ({ at: r.created_at, cls: "", text: `${kindLabel[r.kind]}${r.service_slug ? `: ${esc(svcName(r.service_slug))}` : ""}` })),
          ...appts.filter((a) => a.status === "cancelled" || a.status === "no_show").map((a) => ({ at: a.starts_at, cls: "", text: `${a.status === "no_show" ? "No-show" : "Cancelled"}: ${esc(svcName(a.service_slug, a.title))}` })),
          ...S.messages.filter((m) => m.client_id === id && m.audience === "client" && ["sent", "manual"].includes(m.status)).map((m) => ({ at: m.sent_at || m.created_at, cls: "", text: `Message ${m.status === "sent" ? `sent by ${m.channel}` : "ready to send"}: ${esc(m.subject)}` })),
        ].sort((a, b) => String(b.at).localeCompare(String(a.at)));
        $("#clTimeline", root).innerHTML = items.length ? items.map((i) => `<div class="${i.cls}"><time>${niceDay(i.at)}</time>${i.text}</div>`).join("") : `<div>No history yet.</div>`;
      }
      timeline();
    });
  }

  /* ================= MESSAGES ================= */
  async function providerStatus() {
    if (S.provider) return S.provider;
    try { const r = await fetch(`${API}/functions/v1/sirius-messenger`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "status" }) }); S.provider = await r.json(); }
    catch { S.provider = { email: false, sms: false }; }
    return S.provider;
  }
  function renderMessages() {
    const f = S.msgFilter;
    const groups = { manual: (m) => m.status === "manual", queued: (m) => m.status === "queued" || m.status === "sending", sent: (m) => m.status === "sent", problems: (m) => m.status === "failed" };
    const rows = S.messages.filter(groups[f] || (() => true));
    const count = (k) => S.messages.filter(groups[k]).length;
    $("#v-messages").innerHTML = `
      <div class="view-head"><h1>Messages</h1><div class="actions"><button class="btn btn-sm btn-light" type="button" id="mRun">Send due messages now</button><button class="btn btn-sm btn-light" type="button" id="mTpl">Edit message templates</button></div></div>
      <div class="card"><div class="provider" id="mProv"><span class="tag">Checking email and SMS…</span></div>
        <p class="small muted">Confirmations, reminders, thank-yous, rewards, rebook nudges, birthdays and win-backs are written automatically. With email or SMS connected they send themselves. Anything that can't be sent automatically waits here: tap WhatsApp to send it from your phone.</p></div>
      <div class="filters-row">${[["manual", `To send (${count("manual")})`], ["queued", `Scheduled (${count("queued")})`], ["sent", "Sent"], ["problems", `Problems (${count("problems")})`]].map(([k, l]) => `<button class="chip-btn" type="button" data-f="${k}" aria-pressed="${k === f}">${l}</button>`).join("")}</div>
      <div class="list">${rows.length ? rows.slice(0, 150).map((m) => `
        <article class="item">
          <div class="item-top"><b>${esc(S.templates.find((t) => t.kind === m.kind)?.label || m.kind)}</b><span class="small muted">${m.status === "queued" ? `sends ${niceDay(m.send_after)} ${niceTime(m.send_after)}` : ago(m.sent_at || m.created_at)}</span></div>
          <div class="meta-row"><span class="tag">${esc(m.to_name || "")}</span>${m.to_phone ? `<span class="tag">${esc(m.to_phone)}</span>` : ""}${m.to_email ? `<span class="tag">${esc(m.to_email)}</span>` : ""}${m.channel ? `<span class="tag green">${m.channel}</span>` : ""}${m.is_sample ? `<span class="tag">demo</span>` : ""}</div>
          <div class="msg-body">${esc(m.body)}</div>
          ${m.error && m.status !== "manual" ? `<p class="small" style="color:var(--err)">${esc(m.error)}</p>` : ""}
          <div class="actions">
            ${m.status === "manual" || m.status === "failed" ? `${m.to_phone ? `<a class="btn btn-sm" href="${wa(m.to_phone, m.body)}" target="_blank" rel="noopener" data-sent="${m.id}" data-ch="whatsapp">WhatsApp</a><a class="btn btn-sm btn-light" href="${sms(m.to_phone, m.body)}" data-sent="${m.id}">Text</a>` : ""}${m.to_email ? `<a class="btn btn-sm btn-light" href="mailto:${esc(m.to_email)}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}" data-sent="${m.id}" data-ch="email">Email</a>` : ""}<button class="btn btn-sm btn-ghost" type="button" data-skip="${m.id}">Don't send</button>` : ""}
            ${m.status === "queued" ? `<button class="btn btn-sm btn-ghost" type="button" data-skip="${m.id}">Cancel</button>` : ""}
          </div></article>`).join("") : `<div class="empty">${f === "manual" ? "Nothing waiting. You're all caught up." : "Nothing here."}</div>`}</div>`;
    const root = $("#v-messages");
    $$("[data-f]", root).forEach((b) => b.addEventListener("click", () => { S.msgFilter = b.dataset.f; renderMessages(); }));
    $$("[data-sent]", root).forEach((a) => a.addEventListener("click", () => setTimeout(async () => {
      await db.update("sirius_messages", `id=eq.${a.dataset.sent}`, { status: "sent", channel: a.dataset.ch || "sms", sent_at: new Date().toISOString(), error: null });
      await load(); toast("Marked as sent");
    }, 400)));
    $$("[data-skip]", root).forEach((b) => b.addEventListener("click", async () => { await db.update("sirius_messages", `id=eq.${b.dataset.skip}`, { status: "skipped" }); await load(); toast("Won't be sent"); }));
    $("#mTpl", root).addEventListener("click", templatesSheet);
    $("#mRun", root).addEventListener("click", async () => {
      try {
        const r = await fetch(`${API}/functions/v1/sirius-messenger`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ action: "run" }) });
        const d = await r.json(); await load();
        toast(d.error ? d.error : `${d.processed} checked: ${d.sent} sent, ${d.manual} ready for WhatsApp`);
      } catch { toast("Couldn't reach the sender. Try again shortly."); }
    });
    providerStatus().then((p) => { const el = $("#mProv"); if (el) el.innerHTML = `<span class="tag ${p.email ? "green" : "amber"}">Email ${p.email ? "connected" : "not connected"}</span><span class="tag ${p.sms ? "green" : "amber"}">SMS ${p.sms ? "connected" : "not connected"}</span><span class="tag green">WhatsApp one-tap ready</span>`; });
  }
  function templatesSheet() {
    openSheet("Automatic messages", `
      <p class="small muted">Words in {curly brackets} are filled in for each client: {first_name}, {service}, {date}, {time}, {card_link}, {book_link}, {stars}, {stars_needed}, {reward}, {birthday_offer}, {referral_code}. Offers (rebook, birthday, we miss you, Circle welcome) only go to people in the Sirius Circle.</p>
      ${S.templates.map((t) => `<div class="tpl" data-kind="${t.kind}">
        <div class="item-top"><b>${esc(t.label)}</b><label class="switch"><input type="checkbox" ${t.enabled ? "checked" : ""} data-on>On</label></div>
        <div class="field"><label class="label">Subject (emails)</label><input class="mini" data-subject value="${esc(t.subject)}" maxlength="140"></div>
        <div class="field"><label class="label">Message</label><textarea class="mini" data-body maxlength="1200">${esc(t.body)}</textarea></div>
        <button class="btn btn-sm btn-light" type="button" data-save>Save</button></div>`).join("")}`, (root) => {
      $$(".tpl", root).forEach((el) => $("[data-save]", el).addEventListener("click", async () => {
        try { await db.update("sirius_templates", `kind=eq.${el.dataset.kind}`, { enabled: $("[data-on]", el).checked, subject: $("[data-subject]", el).value, body: $("[data-body]", el).value }); S.templates = await db.get("sirius_templates?select=*&order=sort"); toast("Template saved"); }
        catch (e) { toast(e.message); }
      }));
    });
  }

  /* ================= INSIGHTS ================= */
  function renderInsights() {
    const since = Date.now() - S.period * 864e5;
    const inP = (ts) => new Date(ts).getTime() >= since;
    const reqs = S.requests.filter((r) => inP(r.created_at));
    const enquiries = reqs.filter((r) => r.kind !== "circle");
    const converted = enquiries.filter((r) => ["booked", "completed"].includes(r.status) || S.appts.some((a) => a.request_id === r.id && a.status !== "cancelled"));
    const appts = S.appts.filter((a) => inP(a.starts_at) && new Date(a.starts_at) <= Date.now());
    const done = appts.filter((a) => a.status === "completed");
    const revenue = done.reduce((s, a) => s + (a.price_pence || 0), 0);
    const newClients = S.clients.filter((c) => inP(c.created_at) && !c.is_sample);
    const referrals = newClients.filter((c) => c.referred_by);
    const clicks = S.clicks.filter((c) => inP(c.at));
    const tally = (arr, key) => Object.entries(arr.reduce((m, x) => { const k = key(x); m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
    const bars = (pairs) => { const max = Math.max(1, ...pairs.map((p) => p[1])); return pairs.length ? `<div class="bars">${pairs.slice(0, 8).map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><i style="width:${(v / max) * 100}%"></i><span>${v}</span></div>`).join("")}</div>` : `<p class="muted small">No data yet.</p>`; };
    $("#v-insights").innerHTML = `
      <div class="view-head"><h1>Insights</h1><div class="filters-row">${[[30, "30 days"], [90, "90 days"], [365, "12 months"]].map(([k, l]) => `<button class="chip-btn" type="button" data-p="${k}" aria-pressed="${k === S.period}">${l}</button>`).join("")}</div></div>
      <div class="stat-grid">
        <div><b>${enquiries.length}</b><span>bookings and requests</span></div>
        <div><b>${enquiries.length ? Math.round((converted.length / enquiries.length) * 100) : 0}%</b><span>turned into appointments</span></div>
        <div><b>${money(revenue)}</b><span>logged from ${done.length} visits</span></div>
        <div><b>${newClients.length}</b><span>new clients (${referrals.length} referred)</span></div>
      </div>
      <div class="cols">
        <div class="card"><h2>Where enquiries came from</h2>${bars(tally(enquiries, sourceOf))}</div>
        <div class="card"><h2>Most requested</h2>${bars(tally(enquiries.filter((r) => r.service_slug), (r) => svcName(r.service_slug)))}</div>
        <div class="card"><h2>Taps on the website</h2>${bars(tally(clicks, (c) => ({ call: "Call", whatsapp: "WhatsApp", instagram: "Instagram", directions: "Directions", email: "Email" })[c.kind] || c.kind))}</div>
        <div class="card"><h2>Diary</h2>${bars([["Completed", done.length], ["Cancelled", appts.filter((a) => a.status === "cancelled").length], ["No-shows", appts.filter((a) => a.status === "no_show").length], ["Booked online", appts.filter((a) => a.source === "online").length]])}</div>
        <div class="card"><h2>Sirius Stars</h2>${bars([["Circle members", S.clients.filter((c) => c.marketing_opt_in).length], ["Rewards ready", S.clients.filter((c) => c.stars >= starsNeeded()).length], ["Rewards used", S.clients.reduce((s, c) => s + c.rewards_redeemed, 0)], ["Stars earned", S.clients.reduce((s, c) => s + c.stars_lifetime, 0)]])}</div>
        <div class="card"><h2>Devices</h2>${bars(tally(enquiries.filter((r) => r.device), (r) => r.device))}</div>
      </div>`;
    $$("[data-p]", $("#v-insights")).forEach((b) => b.addEventListener("click", () => { S.period = +b.dataset.p; renderInsights(); }));
  }

  /* ================= SETTINGS ================= */
  function renderSettings() {
    const st = S.settings;
    const byDay = (w) => S.hours.filter((h) => h.weekday === w);
    $("#v-settings").innerHTML = `
      <div class="view-head"><h1>Settings</h1></div>
      <div class="set-grid">
        <div class="card"><h2>Online booking hours</h2>
          <p class="small muted">Clients can only book inside these hours. Use the diary to block holidays and breaks.</p>
          <div id="hoursEdit">${[1, 2, 3, 4, 5, 6, 0].map((w) => `<div class="hours-row" data-w="${w}"><b>${DAYS[w].slice(0, 3)}</b><div class="wins">${(byDay(w).length ? byDay(w) : []).map((h) => winRow(h.start_time, h.end_time)).join("")}<button class="link small" type="button" data-addwin style="background:none;border:0;padding:0;cursor:pointer;justify-self:start">${byDay(w).length ? "Add another window" : "Closed. Add hours"}</button></div></div>`).join("")}</div>
          <button class="btn btn-sm" type="button" id="hSave">Save hours</button></div>

        <div class="card"><h2>Booking rules</h2>
          <label class="switch"><input type="checkbox" id="sOpen" ${st.booking_open ? "checked" : ""}>Online booking is open</label>
          <div class="grid-2">
            ${numField("sStep", "Start times every (mins)", st.slot_step_mins)}${numField("sBuffer", "Gap between clients (mins)", st.buffer_mins)}
            ${numField("sNotice", "Minimum notice (hours)", st.min_notice_hours)}${numField("sAhead", "Book up to (days ahead)", st.max_days_ahead)}
            ${numField("sCancel", "Clients can cancel up to (hours before)", st.cancel_notice_hours)}${numField("sPatch", "New colour clients: earliest (hours)", st.patch_test_hours)}
          </div>
          <button class="btn btn-sm" type="button" id="rSave">Save rules</button></div>

        <div class="card"><h2>Sirius Stars</h2>
          <div class="grid-2">${numField("lNeed", "Stars for a reward", st.stars_needed)}${numField("lRef", "Bonus stars for a referral", st.referral_stars)}</div>
          <div class="field"><label class="label" for="lReward">Reward</label><input class="mini" id="lReward" value="${esc(st.reward_text)}" maxlength="120"></div>
          <div class="field"><label class="label" for="lBday">Birthday offer</label><input class="mini" id="lBday" value="${esc(st.birthday_offer)}" maxlength="60"></div>
          <button class="btn btn-sm" type="button" id="lSave">Save</button></div>

        <div class="card"><h2>Messages</h2>
          <label class="switch"><input type="checkbox" id="mOn" ${st.messaging_on ? "checked" : ""}>Automatic messages are on</label>
          <div class="grid-2">
            <div class="field"><label class="label" for="mAlertEmail">Send new booking alerts to (email)</label><input class="mini" id="mAlertEmail" type="email" value="${esc(st.alert_email || "")}"></div>
            <div class="field"><label class="label" for="mAlertPhone">or by text to</label><input class="mini" id="mAlertPhone" type="tel" value="${esc(st.alert_phone || "")}"></div>
            ${numField("mRem", "Reminder (hours before)", st.reminder_hours)}${numField("mThanks", "Thank-you (hours after)", st.thank_you_hours)}
            ${numField("mWin", "We miss you after (weeks)", st.winback_weeks)}
          </div>
          <div class="field"><label class="label" for="mReview">Google review link (added to thank-you messages)</label><input class="mini" id="mReview" value="${esc(st.review_url || "")}" placeholder="https://g.page/r/..."></div>
          <div class="field"><label class="label" for="mSite">Website address used in messages</label><input class="mini" id="mSite" value="${esc(st.site_url || "")}"></div>
          <button class="btn btn-sm" type="button" id="mSave">Save</button></div>

        <div class="card" style="grid-column:1/-1"><h2>Services and prices</h2>
          <p class="small muted">Changes show on the website straight away. Turn off "Book online" for anything that needs a consultation first.</p>
          <div id="svcEdit">${S.services.map(svcRow).join("")}</div>
          <button class="btn btn-sm btn-light" type="button" id="svcAdd">Add a service</button></div>

        <div class="card"><h2>Team access</h2>
          <p class="small muted">People who can open this dashboard. They also need a login created in Supabase (Authentication, Add user).</p>
          ${S.admins.map((a) => `<div class="item-top"><span>${esc(a.email)} <span class="tag">${a.role}</span></span>${a.email === session.email ? `<span class="small muted">you</span>` : `<button class="link small" type="button" data-rmadmin="${esc(a.email)}" style="background:none;border:0;cursor:pointer">Remove</button>`}</div>`).join("")}
          <form id="adForm" style="display:flex;gap:8px"><input class="mini" id="adEmail" type="email" placeholder="email@example.com"><button class="btn btn-sm" type="submit">Add</button></form></div>

        <div class="card"><h2>Demo data</h2>
          <p class="small muted">Load pretend clients, bookings and messages to show how everything works. They're marked "demo", never messaged, and removed in one tap.</p>
          <div class="actions"><button class="btn btn-sm btn-light" type="button" id="demoAdd">Load demo data</button><button class="btn btn-sm btn-ghost" type="button" id="demoDel">Remove demo data</button></div></div>
      </div>`;
    const root = $("#v-settings");
    $$("[data-addwin]", root).forEach((b) => b.addEventListener("click", () => { b.insertAdjacentHTML("beforebegin", winRow("09:30", "17:30")); b.textContent = "Add another window"; wireWins(); }));
    const wireWins = () => $$("[data-rmwin]", root).forEach((b) => (b.onclick = () => b.closest(".win").remove()));
    wireWins();
    $("#hSave", root).addEventListener("click", async () => {
      const rows = $$(".hours-row", root).flatMap((r) => $$(".win", r).map((w) => ({ weekday: +r.dataset.w, start_time: $("[data-s]", w).value, end_time: $("[data-e]", w).value }))).filter((x) => x.start_time && x.end_time);
      if (rows.some((x) => x.end_time <= x.start_time)) return toast("Each closing time needs to be after the opening time");
      try { await db.remove("sirius_availability", "id=not.is.null"); if (rows.length) await db.insert("sirius_availability", rows); await load(); toast("Hours saved"); } catch (e) { toast(e.message); }
    });
    const num = (id) => +$("#" + id, root).value;
    const saveSettings = async (body, msg) => { try { await db.update("sirius_settings", "id=eq.1", body); await load(); toast(msg); } catch (e) { toast(e.message.includes("check") ? "One of those numbers is out of range" : e.message); } };
    $("#rSave", root).addEventListener("click", () => saveSettings({ booking_open: $("#sOpen", root).checked, slot_step_mins: num("sStep"), buffer_mins: num("sBuffer"), min_notice_hours: num("sNotice"), max_days_ahead: num("sAhead"), cancel_notice_hours: num("sCancel"), patch_test_hours: num("sPatch") }, "Booking rules saved"));
    $("#lSave", root).addEventListener("click", () => saveSettings({ stars_needed: num("lNeed"), referral_stars: num("lRef"), reward_text: $("#lReward", root).value.trim(), birthday_offer: $("#lBday", root).value.trim() }, "Sirius Stars saved"));
    $("#mSave", root).addEventListener("click", () => saveSettings({ messaging_on: $("#mOn", root).checked, alert_email: $("#mAlertEmail", root).value.trim() || null, alert_phone: $("#mAlertPhone", root).value.trim() || null, reminder_hours: num("mRem"), thank_you_hours: num("mThanks"), winback_weeks: num("mWin"), review_url: $("#mReview", root).value.trim() || null, site_url: $("#mSite", root).value.trim().replace(/\/$/, "") }, "Message settings saved"));
    $$(".svc-edit", root).forEach(wireSvc);
    $("#svcAdd", root).addEventListener("click", () => { $("#svcEdit", root).insertAdjacentHTML("beforeend", svcRow({ slug: "", name: "", category: "colour", from_pence: null, duration_mins: 60, online_booking: true, patch_test: false, active: true, rebook_weeks: 8, sort: (S.services.at(-1)?.sort || 0) + 10 })); wireSvc($(".svc-edit:last-child", root)); });
    $("#adForm", root).addEventListener("submit", async (e) => { e.preventDefault(); const em = $("#adEmail", root).value.trim().toLowerCase(); if (!em) return; try { await db.insert("sirius_admins", { email: em, role: "owner" }); await load(); toast("Added. Create their login in Supabase if they don't have one."); } catch (x) { toast(x.message); } });
    $$("[data-rmadmin]", root).forEach((b) => b.addEventListener("click", async () => { if (!confirm(`Remove ${b.dataset.rmadmin}?`)) return; await db.remove("sirius_admins", `email=eq.${encodeURIComponent(b.dataset.rmadmin)}`); await load(); toast("Removed"); }));
    $("#demoAdd", root).addEventListener("click", loadDemo);
    $("#demoDel", root).addEventListener("click", async () => { if (!confirm("Remove all demo clients, bookings and messages?")) return; await db.remove("sirius_clients", "is_sample=eq.true"); await load(); toast("Demo data removed"); });
  }
  const numField = (id, label, v) => `<div class="field"><label class="label" for="${id}">${label}</label><input class="mini" id="${id}" type="number" value="${v ?? ""}"></div>`;
  const winRow = (s, e) => `<div class="win"><input type="time" data-s value="${String(s).slice(0, 5)}" aria-label="Opens"><span>to</span><input type="time" data-e value="${String(e).slice(0, 5)}" aria-label="Closes"><button class="icon-btn" type="button" data-rmwin aria-label="Remove">×</button></div>`;
  const CAT_LABEL = { consultation: "Consultation", extensions: "Extensions", blonde: "Blonde and Airtouch", colour: "Colour", cut: "Cut and style", care: "Treatment" };
  const svcRow = (s) => `<div class="svc-edit" data-slug="${esc(s.slug)}" data-sort="${s.sort}">
    <div class="row"><input data-k="name" value="${esc(s.name)}" placeholder="Service name" aria-label="Service name">
      <select data-k="category" aria-label="Category">${Object.entries(CAT_LABEL).map(([k, l]) => `<option value="${k}" ${k === s.category ? "selected" : ""}>${l}</option>`).join("")}</select>
      <input data-k="price" type="number" step="0.5" min="0" value="${s.from_pence == null ? "" : s.from_pence / 100}" placeholder="From £ (blank = quoted)" aria-label="From price in pounds">
      <input data-k="duration_mins" type="number" step="5" min="5" value="${s.duration_mins ?? ""}" placeholder="Mins" aria-label="Minutes"></div>
    <input data-k="blurb" value="${esc(s.blurb || "")}" placeholder="One line for the price list" maxlength="160" aria-label="Description">
    <div class="checks"><label><input type="checkbox" data-k="online_booking" ${s.online_booking ? "checked" : ""}>Book online</label><label><input type="checkbox" data-k="patch_test" ${s.patch_test ? "checked" : ""}>Needs skin test</label><label><input type="checkbox" data-k="active" ${s.active ? "checked" : ""}>Show on website</label>
      <label>Rebook after <input data-k="rebook_weeks" type="number" min="1" max="52" value="${s.rebook_weeks ?? ""}" style="width:64px;min-height:34px"> weeks</label>
      <button class="btn btn-sm btn-light" type="button" data-savesvc>Save</button></div></div>`;
  function wireSvc(el) {
    $("[data-savesvc]", el).addEventListener("click", async () => {
      const v = (k) => $(`[data-k="${k}"]`, el);
      const name = v("name").value.trim(); if (name.length < 2) return toast("Add a service name");
      const body = { name, category: v("category").value, from_pence: v("price").value === "" ? null : Math.round(+v("price").value * 100), duration_mins: +v("duration_mins").value || null, blurb: v("blurb").value.trim() || null, online_booking: v("online_booking").checked, patch_test: v("patch_test").checked, active: v("active").checked, rebook_weeks: +v("rebook_weeks").value || null };
      try {
        if (el.dataset.slug) await db.update("sirius_services", `slug=eq.${el.dataset.slug}`, body);
        else { const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40); await db.insert("sirius_services", { ...body, slug, sort: +el.dataset.sort }); el.dataset.slug = slug; }
        S.services = await db.get("sirius_services?select=*&order=sort"); toast("Saved. The website price list is updated.");
      } catch (e) { toast(e.message); }
    });
  }

  /* ---------------- demo data ---------------- */
  async function loadDemo() {
    if (S.clients.some((c) => c.is_sample)) return toast("Demo data is already loaded");
    const today = londonDate();
    const people = [
      ["Sophie Turner", "07700 900101", "sophie@example.com", 5, true, 7], ["Chloe Martin", "07700 900102", null, 2, true, 3], ["Ella Hughes", "07700 900103", "ella@example.com", 6, false, null],
      ["Grace Walker", "07700 900104", null, 1, true, 12], ["Amelia Price", "07700 900105", "amelia@example.com", 0, true, null], ["Jess Morgan", "07700 900106", null, 3, false, 5],
    ];
    try {
      const made = await db.insert("sirius_clients", people.map(([n, p, e, , o, b]) => ({ full_name: n, phone: p.replace(/\s/g, ""), email: e, marketing_opt_in: o, opt_in_at: o ? new Date().toISOString() : null, birthday_month: b, source: "booking", first_touch: ["instagram", "google", "direct", "instagram", "ai-search", "facebook"][people.findIndex((x) => x[0] === n)], is_sample: true })));
      const svcs = ["airtouch", "toner", "balayage", "cut-blow-dry", "root-colour", "blow-dry-waves"].filter((s) => service(s));
      const past = [];
      made.forEach((c, i) => {
        for (let v = 0; v < people[i][3]; v++) {
          const d = addDays(today, -(14 + v * 42 + i * 3));
          const st = londonISO(d, `${10 + (v % 5)}:00`), en = new Date(new Date(st).getTime() + 60 * 60000).toISOString();
          past.push({ client_id: c.id, service_slug: svcs[(i + v) % svcs.length], starts_at: st, ends_at: en, blocks_until: en, status: "completed", source: "manual", price_pence: [18000, 3500, 13000, 3500, 5000, 2800][(i + v) % 6], is_sample: true });
        }
      });
      if (past.length) await db.insert("sirius_appointments", past);
      const future = [[0, 1, "11:00", "toner"], [1, 2, "09:30", "balayage"], [4, 3, "13:00", "consultation"], [3, 0, "15:30", "cut-blow-dry"]];
      for (const [ci, dd, t, s] of future) {
        let day = addDays(today, dd); if (new Date(day + "T12:00:00Z").getUTCDay() === 0) day = addDays(day, 1);
        const svc = service(s) || S.services[0];
        const st = londonISO(day, t), en = new Date(new Date(st).getTime() + (svc.duration_mins || 60) * 60000).toISOString();
        const [rq] = await db.insert("sirius_requests", { client_id: made[ci].id, kind: "booking", service_slug: svc.slug, new_client: ci === 4, preferred_date: day, hair_length: "long", hair_history: ci === 1 ? ["Box dye"] : [], goal: ci === 1 ? "Soft lived-in blonde, low maintenance" : null, status: "booked", utm_source: ci === 0 ? "instagram" : null, referrer: ci === 3 ? "https://www.google.com/" : null, device: "mobile", is_sample: true });
        await db.insert("sirius_appointments", { client_id: made[ci].id, request_id: rq.id, service_slug: svc.slug, starts_at: st, ends_at: en, blocks_until: new Date(new Date(en).getTime() + (S.settings.buffer_mins || 0) * 60000).toISOString(), status: "booked", source: "online", price_pence: svc.from_pence, is_sample: true }).catch(() => {});
      }
      await db.insert("sirius_requests", [
        { client_id: made[5].id, kind: "consultation", service_slug: service("colour-correction") ? "colour-correction" : null, new_client: true, preferred_time: "evening", hair_length: "shoulder", hair_history: ["Box dye", "Henna"], goal: "Box black to a soft brunette", referrer: "https://chatgpt.com/", device: "mobile", is_sample: true },
        { client_id: made[2].id, kind: "circle", is_sample: true },
      ]);
      await load(); toast("Demo data loaded"); go("today");
    } catch (e) { toast("Demo data: " + e.message); }
  }

  /* ---------------- start ---------------- */
  if (session) enter().catch(() => showLogin()); else showLogin();
})();
