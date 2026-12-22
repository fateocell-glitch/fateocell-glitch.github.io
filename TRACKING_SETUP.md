# Tracking Setup Handoff (`GTM` + `GA4`) — LIVE

- **Site**: `https://jasonwu-studio.com/` (`www.jasonwu-studio.com` redirects via GitHub Pages; HTTPS enforced)
- **Email Routing**: `jason@jasonwu-studio.com` → `jasonwu.vc@gmail.com` (Cloudflare Email Routing, Active)
- **GTM Container ID**: `GTM-WJJJ7WTM` (installed in `index.html` `<head>` and `<body>`)
- **GA4 Measurement ID**: `G-ZQHN18CH65` (Data Stream ID: `16602453764`, Timezone: Central Time / Chicago GMT-06:00)
- **GTM Status**: **Version 3 Published** (2026-12-21, 11:19 PM)
  - `github.io Google Analytics` firing on `Initialization - All Pages`
  - `GA4 - assistant_open` firing on `CE - assistant_open` (Custom Event `assistant_open`)
  - `GA4 - email_click` firing on `Click - mailto` (Just Links, `Click URL` contains `mailto:`)
  - Built-in variable `Click URL` enabled
- **Realtime Status**: **Verified** (2026-12-21) — GA4 Realtime received live active user (Austin) and custom events `email_click` (2) and `assistant_open` (1).
- **Git Commits**: `7ff7ea8`, `5b2a42d`, `ebd2333`, `1033f18` pushed to `main` on `fateocell-glitch/fateocell-glitch.github.io`.
  - Pending local commit/push: custom domain & email migration (`index.html`, `assistant.js`, `llms.txt`, `sitemap.xml`, `robots.txt`, `worker/index.js`, `TRACKING_SETUP.md`).

## Optional Next Upgrades for `JasonWuWebsite`
1. **Redeploy Cloudflare Worker** (`worker/index.js`) so `https://jasonwu-studio.com` and `https://www.jasonwu-studio.com` are allowed in `ALLOWED_ORIGINS` (CORS).
2. **Pull & push pending domain/email changes** (run `git pull` first to fetch GitHub Pages' auto-generated `CNAME` file).
3. **Add `jasonwu-studio.com` in Google Search Console** and submit `https://jasonwu-studio.com/sitemap.xml`.
4. **Mark `email_click` and `assistant_open` as Key Events** in GA4 once they appear in Admin → Events (24–48h).
5. **Add booking link (Cal.com / Calendly)** + networking QR code with `?utm_source=networking&utm_medium=qr`.
6. **Add Case Studies** once Debby Chiang (Amazing Acupuncture Clinic) and the 6-person CRE Design Studio project produce results.
7. **Healthcare client note**: For medical/acupuncture clients (e.g., Debby), keep GTM **user-provided data collection (email/phone/address) OFF** to stay HIPAA-clean.
