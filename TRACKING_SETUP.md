# Tracking Setup Handoff (`GTM` + `GA4`) — LIVE

- **Site**: `https://fateocell-glitch.github.io/`
- **GTM Container ID**: `GTM-WJJJ7WTM` (installed in `index.html` `<head>` and `<body>`)
- **GA4 Measurement ID**: `G-ZQHN18CH65` (Data Stream ID: `16602453764`, Timezone: Central Time / Chicago GMT-06:00)
- **GTM Status**: **Version 2 Published** (2026-12-21, 10:39 PM) — tag `github.io Google Analytics` firing on `Initialization - All Pages`
- **Git Commit**: `7ff7ea8` pushed to `main` on `fateocell-glitch/fateocell-glitch.github.io`

## Optional Next Upgrades for `JasonWuWebsite`
1. **Verify Realtime**: open `https://fateocell-glitch.github.io/` and check GA4 → Reports → Realtime.
2. **Add custom conversion events in GTM**:
   - `email_click`: Just Links trigger where `Click URL` contains `mailto:`
   - `assistant_open`: track clicks on the AI assistant launcher in `assistant.js`
3. **Bind a custom domain** (replace `github.io` for stronger Austin local client trust).
4. **Add booking link (Cal.com / Calendly)** + networking QR code with `?utm_source=networking&utm_medium=qr`.
5. **Add Case Studies** once Debby Chiang (Amazing Acupuncture Clinic) and the 6-person CRE Design Studio project produce results.
6. **Healthcare client note**: For medical/acupuncture clients (e.g., Debby), keep GTM **user-provided data collection (email/phone/address) OFF** to stay HIPAA-clean.
