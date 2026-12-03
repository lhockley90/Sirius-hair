# Sirius Hair: website, online booking, CRM, loyalty and automatic messages

Website and salon system for **Sirius Hair**, Gemma Eales' studio at 9 Arbour View Court, Northampton NN3 8AR
(hair extensions, colour correction, Airtouch balayage, blonde specialist). Built by AiEngineered.

Plain HTML, CSS and JavaScript with no build step on the server. Hosted on Vercel. Data in Supabase (project
`areugkrecpsgygndplfk`, London region; every table is prefixed `sirius_` and locked with row level security).

## What's in it

| Path | What it is |
| --- | --- |
| `/` | Home: hero, specialisms, gallery with shade filters, price list (live), calendar booking, Sirius Stars, Sirius Circle sign-up, studio, FAQ |
| `/hair-extensions-northampton/` and 3 more | Keyword landing pages for Google, Gemini and ChatGPT |
| `/card/` | Each client's Sirius Stars card: stars, reward, upcoming bookings (cancel), referral code to share |
| `/admin/` | **Sirius Studio**, the salon dashboard (add it to the phone home screen) |
| `/api/calendar` | Private calendar feed so bookings appear in Gemma's phone calendar |
| `/privacy/` | Privacy notice |
| `site.config.json` | Salon details, website address, preview switch |
| `tools/` | `build.mjs` builds every page; `content.mjs` holds the page copy, gallery and FAQs |
| `supabase/` | Database migrations and the `sirius-messenger` edge function (not deployed to Vercel) |

## The system

**Calendar booking.** Clients pick a service and a real free time; the database works out free slots from Gemma's
hours, existing appointments, a gap between clients and blocked time off, and it refuses overlapping bookings outright.
Extensions and colour correction start with a consultation. New colour clients only see times 3+ days ahead (skin test).

**CRM.** Every enquiry, booking and Circle sign-up lands in one client record (matched by mobile or email). Inbox with
photos, hair history and where the client found the site (Instagram, Google, ChatGPT and so on). Client records hold a
colour card for formulas, skin test date, tags, notes and a full timeline. CSV export.

**Sirius Stars loyalty.** A star for every completed visit (added automatically when Gemma taps "Complete visit"),
a reward at 6 stars, and bonus stars when a friend books with your referral code and comes in. All adjustable in Settings.

**Automatic messages.** Booking confirmation, skin test reminder, reminder the day before, moved, cancelled, thank-you
with star count (and review link), reward unlocked, rebook nudge when due, birthday treat, win-back for lapsed clients,
Circle welcome, and alerts to Gemma for new bookings, requests and cancellations. Offers only go to Circle members.
A sender runs every 5 minutes. Templates are editable in the dashboard.

## Going live checklist

1. **Gemma confirms the details**: prices and timings (Dashboard > Settings > Services and prices), online booking
   hours (Settings), reward and birthday offer, and the copy in `tools/content.mjs`. Hours and prices are placeholders.
2. **Her login**: Supabase > Authentication > Users > Add user (tick auto-confirm), then add her email in
   Dashboard > Settings > Team access. `hello@aiengineered.co.uk` already has access.
3. **Remove demo data** if you loaded it (Settings > Demo data).
4. **Messages by email/SMS** (optional; without them, messages wait in the dashboard for one-tap WhatsApp):
   - Email: create a Resend account, verify the sending domain (e.g. aiengineered.co.uk in Cloudflare), then add
     edge function secrets `SIRIUS_RESEND_KEY`, `SIRIUS_MAIL_FROM` (e.g. `Sirius Hair <bookings@aiengineered.co.uk>`)
     and `SIRIUS_REPLY_TO` (Gemma's email).
   - SMS: Twilio account, then `SIRIUS_TWILIO_SID`, `SIRIUS_TWILIO_TOKEN`, `SIRIUS_TWILIO_FROM` (`SiriusHair` or a +44 number).
   - Set Gemma's alert email or mobile in Dashboard > Settings > Messages.
5. **Calendar**: Dashboard > Diary > "Add to iPhone calendar" on Gemma's phone.
6. **Domain**: add it to the Vercel project, then set `siteUrl` in `site.config.json`, run `node tools/build.mjs`,
   and update "Website address used in messages" in Dashboard > Settings.
7. **Switch on Google**: set `"preview": false` in `site.config.json`, run `node tools/build.mjs`, commit. This removes
   the noindex tags and preview bar, opens robots.txt (including AI crawlers) and publishes the sitemap.
8. Submit the sitemap in Google Search Console, link the site from Instagram and Google Business Profile, and paste the
   Google review link into Dashboard > Settings > Messages.

## Editing

Change `site.config.json` or `tools/content.mjs`, then run `node tools/build.mjs` (Node 18+, no installs) and commit.
CSS and JS are in `assets/`. The dashboard (`admin/`) and card page are not generated.

## Photos

The gallery uses crops of Gemma's Instagram posts (`assets/img/work/`) and the studio photo from her Facebook. Swap in
her original photos when she sends them for sharper images.
