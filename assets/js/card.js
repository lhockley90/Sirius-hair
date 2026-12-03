/* Sirius Stars card: stars, reward progress, upcoming appointments (cancel), referral sharing. */
(() => {
  const C = window.SIRIUS;
  const $ = (s) => document.querySelector(s);
  const H = { apikey: C.supabaseKey, "Content-Type": "application/json" };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const STAR = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l2.6 7.9 7.9 2.6-7.9 2.6L12 22.5l-2.6-7.9L1.5 12l7.9-2.6z" fill="currentColor"/></svg>`;
  const tz = { timeZone: "Europe/London" };
  const when = (iso) => new Date(iso).toLocaleString("en-GB", { ...tz, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).replace(":00", "");

  const qs = new URLSearchParams(location.search);
  let token = qs.get("c");
  try {
    if (token) { localStorage.setItem("sirius_card", token); history.replaceState(null, "", "/card/"); }
    else token = localStorage.getItem("sirius_card");
  } catch {}

  async function rpc(fn, body) {
    const r = await fetch(`${C.supabaseUrl}/rest/v1/rpc/${fn}`, { method: "POST", headers: H, body: JSON.stringify(body) });
    const d = await r.json().catch(() => null);
    if (!r.ok) throw new Error((d && d.message) || "Something went wrong. Message Gemma on Instagram.");
    return d;
  }

  async function load() {
    if (!token) { $("#cardEmpty").hidden = false; return; }
    let c;
    try { c = await rpc("sirius_card", { p_token: token }); } catch { c = null; }
    if (!c) { $("#cardEmpty").hidden = false; try { localStorage.removeItem("sirius_card"); } catch {} return; }
    $("#cardFull").hidden = false;
    const need = c.stars_needed, have = Math.min(c.stars, need), ready = c.stars >= need;
    $("#cardStars").innerHTML = Array.from({ length: need }, (_, i) => STAR.replace("<svg ", `<svg style="opacity:${i < have ? 1 : 0.25}" `)).join("");
    $("#cardLine").textContent = ready ? "Reward ready. Mention it at your next appointment." : `${c.stars} of ${need} stars. ${need - c.stars} more visit${need - c.stars === 1 ? "" : "s"} to your reward.`;
    $("#cardHello").textContent = `Hi ${c.first_name}`;
    $("#cardReward").textContent = ready ? `You've earned: ${c.reward}.` : `Your reward at ${need} stars: ${c.reward.charAt(0).toLowerCase() + c.reward.slice(1)}.`;
    if (c.next_due && !c.upcoming.length) $("#cardBook").textContent = "You're due a refresh. Book now";

    const box = $("#cardAppts");
    box.innerHTML = c.upcoming.length ? c.upcoming.map((a) => `
      <div class="appt"><div><b>${esc(a.service)}</b><br><span class="muted">${when(a.starts_at)}</span></div>
      ${a.can_cancel ? `<button class="btn btn-sm btn-light" type="button" data-cancel="${a.id}">Cancel</button>` : `<span class="small muted">Inside ${c.cancel_notice_hours}h: message Gemma</span>`}</div>`).join("")
      : `<p class="muted">Nothing booked yet.</p>`;
    box.querySelectorAll("[data-cancel]").forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Cancel this appointment? The time will be released for someone else.")) return;
      b.disabled = true;
      try { await rpc("sirius_cancel", { p_card: token, p_appointment: b.dataset.cancel }); $("#cardMsg").textContent = "Cancelled. You can book a new time whenever suits."; load(); }
      catch (e) { $("#cardMsg").className = "form-msg is-error"; $("#cardMsg").textContent = e.message; b.disabled = false; }
    }));

    $("#cardCode").textContent = c.referral_code;
    $("#cardRefText").textContent = `Share your code with friends. When they book with it and come in for the first time, you get ${c.referral_stars} bonus stars.`;
    const link = `${location.origin}/?ref=${encodeURIComponent(c.referral_code)}#book`;
    const text = `I get my hair done by Gemma at Sirius Hair in Northampton. Book with my code ${c.referral_code}: ${link}`;
    $("#cardShare").onclick = async () => {
      if (navigator.share) { try { await navigator.share({ title: "Sirius Hair", text }); } catch {} }
      else { location.href = `https://wa.me/?text=${encodeURIComponent(text)}`; }
    };
    const since = new Date(c.member_since + "T12:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    $("#cardMeta").textContent = `Member since ${since}. ${c.visits} visit${c.visits === 1 ? "" : "s"}, ${c.stars_lifetime} stars earned in total${c.rewards_redeemed ? `, ${c.rewards_redeemed} reward${c.rewards_redeemed === 1 ? "" : "s"} enjoyed` : ""}. Keep this page private: it's your personal link.`;
  }
  load();
})();
