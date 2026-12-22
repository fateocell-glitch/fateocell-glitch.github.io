# Tracking Setup Handoff (`GTM` + `GA4`) — LIVE

- **Site**: `https://fateocell-glitch.github.io/`
- **GTM Container ID**: `GTM-WJJJ7WTM` (installed in `index.html` `<head>` and `<body>`)
- **GA4 Measurement ID**: `G-ZQHN18CH65` (Data Stream ID: `16602453764`, Timezone: Central Time / Chicago GMT-06:00)
- **GTM Status**: **Version 3 Published** (2026-12-21, 11:19 PM)
  - `github.io Google Analytics` firing on `Initialization - All Pages`
  - `GA4 - assistant_open` firing on `CE - assistant_open` (Custom Event `assistant_open`)
  - `GA4 - email_click` firing on `Click - mailto` (Just Links, `Click URL` contains `mailto:`)
  - Built-in variable `Click URL` enabled
- **Realtime Status**: **Verified** (2026-12-21) — GA4 Realtime received live active user (`United States`).
- **Git Commit**: `7ff7ea8` / `5b2a42d` pushed to `main` on `fateocell-glitch/fateocell-glitch.github.io`
  - Pending local commit/push: `assistant.js` (`dataLayer.push({ event: "assistant_open" })`), `index.html` (`assistant.js?v=11`), `.gitignore` (ignores `open-design/` and `repo/`).

## Optional Next Upgrades for `JasonWuWebsite`
1. **Push pending local changes** (`assistant.js`, `index.html`, `.gitignore`) to `main` so `assistant_open` starts firing in production, then verify both `assistant_open` and `email_click` in GA4 Realtime.
2. **Bind a custom domain** (replace `github.io` for stronger Austin local client trust).
3. **Add booking link (Cal.com / Calendly)** + networking QR code with `?utm_source=networking&utm_medium=qr`.
4. **Add Case Studies** once Debby Chiang (Amazing Acupuncture Clinic) and the 6-person CRE Design Studio project produce results.
5. **Healthcare client note**: For medical/acupuncture clients (e.g., Debby), keep GTM **user-provided data collection (email/phone/address) OFF** to stay HIPAA-clean.
