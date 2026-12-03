/* Sirius Hair website: navigation, gallery, live prices, calendar booking, Sirius Circle. No dependencies. */
(() => {
  const C = window.SIRIUS;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const API = C.supabaseUrl;
  const H = { apikey: C.supabaseKey, "Content-Type": "application/json" };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const store = {
    get: (k, s = localStorage) => { try { return s.getItem(k); } catch { return null; } },
    set: (k, v, s = localStorage) => { try { v == null ? s.removeItem(k) : s.setItem(k, v); } catch {} },
  };
  const loadedAt = performance.now();

  async function rpc(fn, body) {
    const res = await fetch(`${API}/rest/v1/rpc/${fn}`, { method: "POST", headers: H, body: JSON.stringify(body || {}) });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error((data && (data.message || data.hint)) || "That didn't go through. Try again, or message Gemma on Instagram.");
    return data;
  }

  /* ---------- where visitors come from (first touch, this session) ---------- */
  const qs = new URLSearchParams(location.search);
  if (!store.get("sirius_attr", sessionStorage)) {
    store.set("sirius_attr", JSON.stringify({
      utm_source: qs.get("utm_source") || "", utm_medium: qs.get("utm_medium") || "", utm_campaign: qs.get("utm_campaign") || "",
      referrer: document.referrer && !document.referrer.startsWith(location.origin) ? document.referrer.slice(0, 200) : "",
      landing: location.pathname.slice(0, 200),
    }), sessionStorage);
  }
  const attr = () => { try { return JSON.parse(store.get("sirius_attr", sessionStorage)) || {}; } catch { return {}; } };
  if (qs.get("ref")) store.set("sirius_ref", qs.get("ref").toUpperCase().slice(0, 20));
  const device = () => (matchMedia("(max-width: 760px)").matches ? "mobile" : matchMedia("(max-width: 1100px)").matches ? "tablet" : "desktop");

  /* ---------- call / WhatsApp / Instagram / directions clicks ---------- */
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-track]");
    if (!a) return;
    const body = JSON.stringify({ p_kind: a.dataset.track, p_page: location.pathname, p_source: attr().utm_source || null, p_referrer: attr().referrer || null });
    fetch(`${API}/rest/v1/rpc/sirius_track`, { method: "POST", headers: H, body, keepalive: true }).catch(() => {});
  });

  /* ---------- header ---------- */
  const header = $(".site-header");
  const onScroll = () => header && header.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const toggle = $(".menu-toggle"), links = $("#navLinks");
  if (toggle) {
    toggle.addEventListener("click", () => {
      const open = links.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open);
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    $$("a", links).forEach((a) => a.addEventListener("click", () => { links.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); }));
  }

  /* Silver catches the light as the pointer moves (pointer devices only). */
  if (matchMedia("(hover: hover)").matches && !reduce) {
    const metals = $$(".brand-word, .giant");
    addEventListener("pointermove", (e) => {
      const x = 10 + (e.clientX / innerWidth) * 80;
      metals.forEach((m) => m.style.setProperty("--mx", x + "%"));
    }, { passive: true });
  }

  /* ---------- hero swatches ---------- */
  const rail = $("#swatches");
  if (rail) {
    const sw = $$(".swatch", rail);
    const open = (s) => sw.forEach((x) => { x.classList.toggle("is-open", x === s); x.setAttribute("aria-pressed", x === s); });
    sw.forEach((s) => {
      s.addEventListener("click", () => open(s));
      s.addEventListener("focus", () => open(s));
      if (matchMedia("(hover: hover)").matches) s.addEventListener("pointerenter", () => open(s));
    });
    if (reduce) rail.classList.remove("intro");
    else {
      sw.forEach((s, i) => (s.style.transitionDelay = `0s, 0s, ${i * 70}ms, ${i * 70}ms`));
      requestAnimationFrame(() => requestAnimationFrame(() => rail.classList.remove("intro")));
      setTimeout(() => sw.forEach((s) => (s.style.transitionDelay = "")), 1400);
    }
  }

  /* ---------- gallery + lightbox ---------- */
  const gallery = $("#gallery");
  if (gallery) {
    const figs = $$(".look", gallery);
    const more = $("#moreLooks");
    if (more) more.addEventListener("click", () => { gallery.classList.remove("collapsed"); figs[8] && $("button", figs[8]).focus({ preventScroll: true }); });
    $$(".chip-btn[data-fam]").forEach((b) => b.addEventListener("click", () => {
      gallery.classList.remove("collapsed");
      $$(".chip-btn[data-fam]").forEach((x) => x.setAttribute("aria-pressed", x === b));
      figs.forEach((f) => (f.hidden = b.dataset.fam !== "all" && f.dataset.fam !== b.dataset.fam));
    }));
    const lb = $("#lightbox");
    let cur = 0;
    const visible = () => figs.filter((f) => !f.hidden);
    const show = (fig) => {
      const im = $("img", fig);
      $("#lbImg").src = im.src; $("#lbImg").alt = im.alt;
      $("#lbTitle").textContent = $("figcaption", fig).textContent;
      cur = visible().indexOf(fig);
    };
    figs.forEach((f) => $("button", f).addEventListener("click", () => { show(f); lb.showModal(); }));
    const step = (d) => { const v = visible(); show(v[(cur + d + v.length) % v.length]); };
    $("#lbPrev").addEventListener("click", () => step(-1));
    $("#lbNext").addEventListener("click", () => step(1));
    $("#lbClose").addEventListener("click", () => lb.close());
    lb.addEventListener("click", (e) => { if (e.target === lb) lb.close(); });
    lb.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); });
    $("#lbAsk").addEventListener("click", () => {
      const goal = $("#bGoal");
      if (goal) goal.value = `I'd love something like "${$("#lbTitle").textContent}" from your gallery.` + (goal.value ? "\n" + goal.value : "");
      lb.close();
      $("#book").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    });
  }

  /* ---------- map (loads Google only when asked) ---------- */
  const loadMap = $("#loadMap");
  if (loadMap) loadMap.addEventListener("click", () => {
    $("#mapBox").innerHTML = `<iframe title="Map to Sirius Hair, ${esc(C.salon.street)}" src="${C.salon.mapsEmbed}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`;
  });

  /* ---------- mobile action bar ---------- */
  const bar = $("#actionBar"), book = $("#book"), hero = $(".hero, .page-hero");
  if (bar && "IntersectionObserver" in window) {
    let pastHero = false, inBook = false;
    const sync = () => bar.classList.toggle("show", pastHero && !inBook);
    if (hero) new IntersectionObserver(([e]) => { pastHero = !e.isIntersecting; sync(); }).observe(hero);
    else { pastHero = true; sync(); }
    if (book) new IntersectionObserver(([e]) => { inBook = e.isIntersecting; sync(); }, { threshold: 0 }).observe(book);
  }

  /* ---------- birthday selects ---------- */
  $$("#bBday, #cBday").forEach((s) => (s.innerHTML = `<option value="">Choose a month</option>` + MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join("")));

  /* ---------- money, time ---------- */
  const money = (p) => "£" + (p / 100).toFixed(p % 100 ? 2 : 0);
  const dur = (m) => (!m ? "" : m < 60 ? `${m} mins` : m % 60 === 0 ? `about ${m / 60} hr${m > 60 ? "s" : ""}` : `about ${Math.floor(m / 60)} hr ${m % 60} mins`);
  const priceText = (s) => s.from_pence == null ? "Quoted at consultation" : s.from_pence === 0 ? "Free" : `from ${money(s.from_pence)}`;
  const tz = { timeZone: "Europe/London" };
  const fmtTime = (iso) => new Date(iso).toLocaleTimeString("en-GB", { ...tz, hour: "numeric", minute: "2-digit", hour12: true }).replace(":00", "").replace(" ", "").toLowerCase();
  const fmtDay = (iso) => new Date(iso).toLocaleDateString("en-GB", { ...tz, weekday: "long", day: "numeric", month: "long" });
  const londonHour = (iso) => +new Date(iso).toLocaleString("en-GB", { ...tz, hour: "2-digit", hour12: false });

  /* ---------- live prices + loyalty numbers ---------- */
  const CATS = [["consultation", "Consultations"], ["extensions", "Extensions"], ["blonde", "Blonde and Airtouch"], ["colour", "Colour"], ["cut", "Cut and style"], ["care", "Treatments"]];
  let services = [];
  const servicesReady = fetch(`${API}/rest/v1/sirius_services?select=slug,name,category,blurb,from_pence,duration_mins,patch_test,online_booking&active=eq.true&order=sort`, { headers: H })
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((rows) => (services = rows))
    .catch(() => (services = []));

  servicesReady.then(() => {
    $$("[data-price-slug]").forEach((el) => { const s = services.find((x) => x.slug === el.dataset.priceSlug); if (s) el.textContent = s.from_pence == null ? "Quoted" : s.from_pence === 0 ? "Free" : money(s.from_pence); });
    $$("[data-duration-slug]").forEach((el) => { const s = services.find((x) => x.slug === el.dataset.durationSlug); if (s && s.duration_mins) el.textContent = `Allow ${dur(s.duration_mins).replace("about ", "about ")}`; });
    const tabs = $("#priceTabs"), list = $("#priceList");
    if (!tabs) return;
    if (!services.length) { list.innerHTML = `<li class="price-loading">Prices couldn't load. Message Gemma on Instagram for a quote.</li>`; return; }
    const cats = CATS.filter(([k]) => services.some((s) => s.category === k));
    const render = (k) => {
      $$("button", tabs).forEach((b) => b.setAttribute("aria-selected", b.dataset.cat === k));
      list.innerHTML = services.filter((s) => s.category === k).map((s) => `
        <li class="price-row">
          <h3>${esc(s.name)}</h3>
          <span class="amount">${s.from_pence == null ? "Quoted" : s.from_pence === 0 ? "Free" : `<small>from</small>${money(s.from_pence)}`}</span>
          <p class="meta">${esc(s.blurb || "")}${s.duration_mins ? ` <span class="muted">${dur(s.duration_mins)}.</span>` : ""}</p>
          <a class="link row-act small" href="#book" data-pick="${s.slug}">Book</a>
        </li>`).join("");
    };
    tabs.innerHTML = cats.map(([k, l]) => `<button type="button" role="tab" data-cat="${k}">${l} <span class="muted">${services.filter((s) => s.category === k).length}</span></button>`).join("");
    $$("button", tabs).forEach((b) => b.addEventListener("click", () => render(b.dataset.cat)));
    render(cats.find(([k]) => k === "blonde") ? "blonde" : cats[0][0]);
    list.addEventListener("click", (e) => { const a = e.target.closest("[data-pick]"); if (a) pickService(a.dataset.pick); });
  });

  rpc("sirius_booking_info").then((info) => {
    if (!info) return;
    $$("[data-stars-needed]").forEach((el) => (el.textContent = info.stars_needed));
    $$("[data-referral-stars]").forEach((el) => (el.textContent = info.referral_stars));
    $$("[data-reward]").forEach((el) => (el.textContent = info.reward.charAt(0).toLowerCase() + info.reward.slice(1)));
  }).catch(() => {});

  /* ================= booking ================= */
  const form = $("#bookForm");
  let pickService = () => {};
  if (form) {
    const st = { step: 1, svc: null, mode: "book", slots: [], day: null, slot: null, from: null, photos: [], card: store.get("sirius_card"), cardName: null };
    const steps = $$(".step", form);
    const progress = $$("#progress li");
    const msg = (n, text) => { const m = $(".form-msg", steps[n - 1]); m.className = "form-msg" + (text ? " is-error" : ""); m.textContent = text || ""; };

    function go(n) {
      st.step = n;
      steps.forEach((s, i) => (s.hidden = i !== n - 1));
      progress.forEach((li, i) => { li.className = i < n - 1 ? "done" : i === n - 1 ? "current" : ""; });
      const top = $("#booker").getBoundingClientRect().top;
      if (top < 0 || top > innerHeight * 0.6) $("#booker").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      const first = $("input, select, textarea, button.day, button.slot", steps[n - 1]);
      if (first && n > 1) first.focus({ preventScroll: true });
    }

    /* Step 1: services */
    function renderServices() {
      const box = $("#svcGroups");
      if (!services.length) { box.innerHTML = `<p class="form-msg is-error">Booking couldn't load. Message Gemma on <a class="link" href="${C.salon.instagramDm}">Instagram</a>.</p>`; return; }
      box.innerHTML = CATS.filter(([k]) => services.some((s) => s.category === k)).map(([k, l]) => `
        <div class="svc-group"><p>${l}</p><div class="svc-options">
          ${services.filter((s) => s.category === k).map((s) => `<label class="opt"><input type="radio" name="service" value="${s.slug}"><span><b>${esc(s.name)}</b><small>${priceText(s)}${s.duration_mins ? `, ${dur(s.duration_mins)}` : ""}</small></span></label>`).join("")}
        </div></div>`).join("");
      $$("input[name=service]", box).forEach((i) => i.addEventListener("change", () => setService(i.value)));
    }
    function setService(slug) {
      st.svc = services.find((s) => s.slug === slug) || null;
      const input = $(`input[name=service][value="${slug}"]`, form);
      if (input) input.checked = true;
      st.slot = null; st.slots = []; st.day = null; st.from = null;
      const tip = $("#consultTip");
      if (st.svc && !st.svc.online_booking) {
        const consult = st.svc.category === "extensions" ? "extensions-consultation" : "consultation";
        const cs = services.find((s) => s.slug === consult);
        tip.hidden = false;
        tip.innerHTML = `<span>${esc(st.svc.name)} starts with a consultation, so Gemma can plan the work and give you an exact quote.</span>${cs ? `<button class="btn btn-sm" type="button" id="toConsult">Book a ${esc(cs.name.toLowerCase())} instead</button>` : ""}<span class="small muted">Or continue to send Gemma a request.</span>`;
        const b = $("#toConsult"); if (b) b.addEventListener("click", () => setService(consult));
      } else tip.hidden = true;
      msg(1);
    }
    pickService = (slug) => servicesReady.then(() => { setService(slug); go(1); });

    servicesReady.then(() => {
      renderServices();
      const want = qs.get("service");
      if (want && services.some((s) => s.slug === want)) setService(want);
    });

    /* Returning client on this device */
    if (st.card) {
      rpc("sirius_card", { p_token: st.card }).then((c) => {
        if (!c) { store.set("sirius_card", null); st.card = null; return; }
        st.cardName = c.first_name;
        const r = $(`input[name=new_client][value=false]`, form); if (r && !$(`input[name=new_client]:checked`, form)) r.checked = true;
      }).catch(() => {});
    }
    const savedRef = store.get("sirius_ref");
    if (savedRef) { $("#bRef").value = savedRef; $("#bRef").closest("details").open = true; }

    /* Step 2: photos (resized on the phone, location data stripped) */
    const photoBox = $("#photos"), photoInput = $("#photoInput");
    function renderPhotos() {
      $$(".thumb", photoBox).forEach((t) => t.remove());
      st.photos.forEach((p, i) => {
        const d = document.createElement("div"); d.className = "thumb";
        d.innerHTML = `<img src="${p.url}" alt="Photo ${i + 1}"><button type="button" aria-label="Remove photo ${i + 1}">×</button>`;
        $("button", d).addEventListener("click", () => { URL.revokeObjectURL(p.url); st.photos.splice(i, 1); renderPhotos(); });
        photoBox.insertBefore(d, $("#photoAdd"));
      });
      $("#photoAdd").hidden = st.photos.length >= 4;
    }
    async function shrink(file) {
      const bmp = await createImageBitmap(file).catch(async () => {
        const im = new Image(); im.src = URL.createObjectURL(file); await im.decode(); return im;
      });
      const max = 1600, r = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * r); cv.height = Math.round(bmp.height * r);
      cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
      return new Promise((res) => cv.toBlob(res, "image/jpeg", 0.85));
    }
    photoInput.addEventListener("change", async () => {
      for (const f of [...photoInput.files].slice(0, 4 - st.photos.length)) {
        try { const blob = await shrink(f); if (blob) st.photos.push({ blob, url: URL.createObjectURL(blob) }); }
        catch { msg(2, "One photo couldn't be read. Try a JPG or PNG."); }
      }
      photoInput.value = ""; renderPhotos();
    });

    /* Step 3: live diary */
    const dayKey = (iso) => new Date(iso).toLocaleDateString("en-CA", tz);
    async function loadSlots(from) {
      const groups = $("#slotGroups"); groups.innerHTML = `<p class="muted">Checking Gemma's diary…</p>`;
      const newClient = $(`input[name=new_client]:checked`, form)?.value !== "false";
      try {
        const rows = await rpc("sirius_slots", { p_service: st.svc.slug, p_from: from || null, p_days: 21, p_new_client: newClient });
        st.slots = rows || [];
      } catch { st.slots = []; }
      renderDays(from);
    }
    function renderDays(from) {
      const start = from ? new Date(from + "T12:00:00Z") : new Date();
      const days = [];
      for (let i = 0; i < 21; i++) { const d = new Date(start.getTime() + i * 864e5); days.push(d.toLocaleDateString("en-CA", tz)); }
      const byDay = {}; st.slots.forEach((s) => (byDay[dayKey(s.starts_at)] ||= []).push(s.starts_at));
      const box = $("#days");
      box.innerHTML = days.map((k) => {
        const d = new Date(k + "T12:00:00Z"); const n = (byDay[k] || []).length;
        return `<button class="day" type="button" data-day="${k}" aria-pressed="false" ${n ? "" : "disabled"} aria-label="${d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}${n ? `, ${n} times free` : ", full or closed"}"><small>${d.toLocaleDateString("en-GB", { weekday: "short" })}</small><b>${d.getUTCDate()}</b><small>${d.toLocaleDateString("en-GB", { month: "short" })}</small></button>`;
      }).join("") + `<button class="day" type="button" id="laterDays" aria-label="Show later dates"><small>Later</small><b>›</b><small>dates</small></button>`;
      $$(".day[data-day]", box).forEach((b) => b.addEventListener("click", () => pickDay(b.dataset.day, byDay)));
      $("#laterDays").addEventListener("click", () => { const next = new Date(new Date(days[20] + "T12:00:00Z").getTime() + 864e5).toLocaleDateString("en-CA", tz); st.from = next; loadSlots(next); });
      const firstDay = days.find((k) => byDay[k]);
      if (firstDay) pickDay(st.day && byDay[st.day] ? st.day : firstDay, byDay);
      else {
        $("#slotGroups").innerHTML = `<p class="muted">No online times free in these three weeks.</p>`;
        $("#slotHint").textContent = "Try later dates, or send Gemma a request and she'll find you a time.";
      }
    }
    function pickDay(k, byDay) {
      st.day = k;
      $$(".day[data-day]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.day === k));
      const times = byDay[k] || [];
      const parts = [["Morning", (h) => h < 12], ["Afternoon", (h) => h >= 12 && h < 17], ["Evening", (h) => h >= 17]];
      $("#slotGroups").innerHTML = parts.map(([label, test]) => {
        const t = times.filter((iso) => test(londonHour(iso)));
        return t.length ? `<div><p>${label}</p><div class="slots">${t.map((iso) => `<button class="slot" type="button" data-slot="${iso}" aria-pressed="${iso === st.slot}">${fmtTime(iso)}</button>`).join("")}</div></div>` : "";
      }).join("");
      $$(".slot").forEach((b) => b.addEventListener("click", () => {
        st.slot = b.dataset.slot; $$(".slot").forEach((x) => x.setAttribute("aria-pressed", x === b)); msg(3);
      }));
      const s = st.svc;
      $("#slotHint").textContent = `${s.name}: ${dur(s.duration_mins) || "about an hour"}. Times shown are UK time.`;
    }
    function setMode(mode, why) {
      st.mode = mode;
      $("#slotPicker").hidden = mode !== "book";
      $("#requestPicker").hidden = mode !== "request";
      $("#toRequest").hidden = mode !== "book";
      $("#timeTitle").textContent = mode === "book" ? "Pick a time" : "When suits you?";
      $("#requestWhy").textContent = why || "Tell Gemma when suits and she'll message you with a time.";
      $("#rDate").min = new Date().toLocaleDateString("en-CA", tz);
      $("#bSubmit").textContent = mode === "book" ? "Confirm booking" : "Send request";
    }
    $("#toRequest").addEventListener("click", () => setMode("request"));

    /* Step 4: summary + returning client */
    function renderSummary() {
      const s = st.svc;
      $("#pickedSummary").innerHTML = st.mode === "book"
        ? `<span class="muted small">Your appointment</span><b>${esc(s.name)}</b><span>${fmtDay(st.slot)} at ${fmtTime(st.slot)}</span>`
        : `<span class="muted small">Your request</span><b>${esc(s.name)}</b><span>${$("#rDate").value ? new Date($("#rDate").value + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) : "Any day"}, ${$("#rTime").selectedOptions[0].text.toLowerCase()}</span>`;
      const known = st.card && st.cardName && st.mode === "book";
      $("#asClient").hidden = !known;
      $("#contactFields").hidden = known;
      if (known) $("#asClientText").innerHTML = `Booking as <b>${esc(st.cardName)}</b>. Your details are already saved.`;
    }
    $("#notMe").addEventListener("click", () => { store.set("sirius_card", null); st.card = null; st.cardName = null; renderSummary(); $("#bName").focus(); });
    $("#bOptin").addEventListener("change", (e) => ($("#bBdayWrap").hidden = !e.target.checked));

    /* Navigation between steps */
    form.addEventListener("click", async (e) => {
      if (e.target.closest("[data-back]")) { go(Math.max(1, st.step - 1)); return; }
      if (!e.target.closest("[data-next]")) return;
      if (st.step === 1) {
        if (!st.svc) return msg(1, "Choose a service first.");
        if (!$(`input[name=new_client]:checked`, form)) return msg(1, "Let Gemma know if this is your first visit.");
        msg(1); go(2);
      } else if (st.step === 2) {
        msg(2);
        if (st.svc.online_booking) { setMode("book"); go(3); await loadSlots(st.from); }
        else { setMode("request", `${st.svc.name} is planned at a consultation first. Tell Gemma when suits and she'll be in touch to arrange it.`); go(3); }
      } else if (st.step === 3) {
        if (st.mode === "book" && !st.slot) return msg(3, "Pick a time, or send a request instead.");
        msg(3); renderSummary(); go(4);
      }
    });

    async function uploadPhotos() {
      if (!st.photos.length) return [];
      const id = crypto.randomUUID ? crypto.randomUUID() : ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
      const paths = [];
      for (let i = 0; i < st.photos.length; i++) {
        const path = `inbox/${id}/${i + 1}.jpg`;
        const r = await fetch(`${API}/storage/v1/object/sirius-photos/${path}`, { method: "POST", headers: { apikey: C.supabaseKey, "Content-Type": "image/jpeg", "x-upsert": "false" }, body: st.photos[i].blob });
        if (!r.ok) throw new Error("Your photos didn't upload. Remove them and try again, or send them to Gemma on Instagram.");
        paths.push(path);
      }
      return paths;
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = new FormData(form);
      const known = !$("#contactFields").hidden ? false : true;
      if (!known) {
        if (String(f.get("name")).trim().length < 2) { msg(4, "Add your full name."); return $("#bName").focus(); }
        if (String(f.get("phone")).replace(/\D/g, "").length < 10) { msg(4, "Add a mobile number so Gemma can reach you."); return $("#bPhone").focus(); }
        const em = String(f.get("email") || "").trim();
        if (em && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { msg(4, "Check your email address."); return $("#bEmail").focus(); }
      }
      const btn = $("#bSubmit"), label = btn.textContent;
      btn.disabled = true; btn.textContent = st.photos.length ? "Uploading photos…" : "Booking…"; msg(4);
      try {
        const photos = await uploadPhotos();
        btn.textContent = st.mode === "book" ? "Booking…" : "Sending…";
        const a = attr();
        const common = {
          service: st.svc.slug, name: f.get("name"), phone: f.get("phone"), email: f.get("email") || null,
          new_client: f.get("new_client") === "true", length: f.get("length") || null, history: f.getAll("history"),
          goal: f.get("goal") || null, message: f.get("message") || null, photos,
          opt_in: !!f.get("opt_in"), birthday_month: f.get("birthday_month") || null, company: f.get("company") || null,
          elapsed_ms: Math.round(performance.now() - loadedAt),
          utm_source: a.utm_source || null, utm_medium: a.utm_medium || null, utm_campaign: a.utm_campaign || null,
          referrer: a.referrer || null, landing: a.landing || null, device: device(),
        };
        let res;
        if (st.mode === "book") {
          res = await rpc("sirius_book", { p: { ...common, starts_at: st.slot, card: known ? st.card : null, referral: (f.get("referral") || "").trim() || null } });
          if (res.card) { store.set("sirius_card", res.card); st.card = res.card; st.cardName = res.first_name; }
          store.set("sirius_ref", null);
        } else {
          res = await rpc("sirius_capture", { p: { ...common, kind: "consultation", date: $("#rDate").value || null, time: $("#rTime").value } });
        }
        showResult(res);
      } catch (ex) {
        msg(4, ex.message);
        if (/no longer free|just booked/i.test(ex.message)) { st.slot = null; setTimeout(async () => { go(3); await loadSlots(st.from); msg(3, ex.message); }, 900); }
      } finally { btn.disabled = false; btn.textContent = label; }
    });

    function ics(res) {
      const z = (iso) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
      const card = `${location.origin}/card/?c=${res.card}`;
      const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Sirius Hair//Booking//EN", "BEGIN:VEVENT",
        `UID:${res.appointment_id}@siriushair`, `DTSTAMP:${z(new Date().toISOString())}`, `DTSTART:${z(res.starts_at)}`, `DTEND:${z(res.ends_at)}`,
        `SUMMARY:${res.service} at Sirius Hair`, `LOCATION:Sirius Hair\\, ${C.salon.street}\\, ${C.salon.town} ${C.salon.postcode}`,
        `DESCRIPTION:Manage your booking: ${card}`, "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", "DESCRIPTION:Sirius Hair", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
      return URL.createObjectURL(new Blob([body], { type: "text/calendar" }));
    }

    function showResult(res) {
      form.hidden = true; $("#progress").hidden = true;
      const out = $("#bookResult"); out.hidden = false;
      const s = st.svc;
      if (st.mode === "book") {
        $("#rTitle").textContent = `You're booked in, ${res.first_name || "lovely"}`;
        $("#rTicket").innerHTML = `<b>${esc(res.service)}</b><span>${fmtDay(res.starts_at)} at ${fmtTime(res.starts_at)}</span><span class="muted">${esc(C.salon.street)}, ${esc(C.salon.town)} ${esc(C.salon.postcode)}</span><span class="small muted">Reference <span class="ref">${esc(res.ref)}</span>. A confirmation is on its way${$("#bEmail").value ? " by email" : ""}.</span>`;
        $("#rPatch").hidden = !res.patch_test;
        const z = (iso) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
        const g = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(res.service + " at Sirius Hair")}&dates=${z(res.starts_at)}/${z(res.ends_at)}&location=${encodeURIComponent(`${C.salon.street}, ${C.salon.town} ${C.salon.postcode}`)}&details=${encodeURIComponent(`Manage your booking: ${location.origin}/card/?c=${res.card}`)}`;
        $("#rActions").innerHTML = `<a class="btn" href="${ics(res)}" download="sirius-hair-appointment.ics">Add to calendar</a><a class="btn btn-light" href="${g}" target="_blank" rel="noopener">Google Calendar</a><a class="btn btn-ghost" href="/card/?c=${res.card}">Your Sirius Stars card</a>`;
      } else {
        $("#rTitle").textContent = "Request sent";
        $("#rTicket").innerHTML = `<b>${esc(s.name)}</b><span>Gemma will message you to arrange a time.</span><span class="small muted">Reference <span class="ref">${esc(res.ref)}</span></span>`;
        $("#rPatch").hidden = !(res.patch_test && $(`input[name=new_client]:checked`, form)?.value === "true");
        $("#rActions").innerHTML = `<a class="btn btn-light" href="${C.salon.instagramDm}" target="_blank" rel="noopener" data-track="instagram">Message Gemma on Instagram</a>`;
      }
      out.focus({ preventScroll: true });
      out.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    }

    $("#rAgain").addEventListener("click", () => {
      form.reset(); st.svc = null; st.slot = null; st.photos = []; renderPhotos(); $("#consultTip").hidden = true; $("#bBdayWrap").hidden = true;
      $("#bookResult").hidden = true; $("#progress").hidden = false; form.hidden = false; go(1);
    });
  }

  /* ================= Sirius Circle ================= */
  const circle = $("#circleForm");
  if (circle) circle.addEventListener("submit", async (e) => {
    e.preventDefault();
    const out = $("#cMsg"), f = new FormData(circle), contact = String(f.get("contact") || "").trim();
    const err = (m, el) => { out.className = "form-msg is-error"; out.textContent = m; el?.focus(); };
    if (String(f.get("name")).trim().length < 2) return err("Add your name.", $("#cName"));
    if (!contact) return err("Add your mobile number or email.", $("#cPhone"));
    if (!f.get("consent")) return err("Tick the box so Gemma's allowed to send you offers.", $("#cConsent"));
    const isEmail = contact.includes("@");
    const btn = $("#cSubmit"); btn.disabled = true; out.className = "form-msg"; out.textContent = "Joining…";
    try {
      const a = attr();
      await rpc("sirius_capture", { p: {
        kind: "circle", name: f.get("name"), phone: isEmail ? null : contact, email: isEmail ? contact : null,
        opt_in: true, birthday_month: f.get("birthday_month") || null, company: f.get("company") || null,
        elapsed_ms: Math.round(performance.now() - loadedAt), utm_source: a.utm_source || null, referrer: a.referrer || null, landing: a.landing || null, device: device(),
      } });
      circle.reset();
      out.textContent = "You're in. Look out for your welcome message from Gemma.";
    } catch (ex) { err(ex.message); }
    finally { btn.disabled = false; }
  });
})();
