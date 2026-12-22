# Tracking Setup Handoff (`GTM` + `GA4`)

- **Site**: `https://fateocell-glitch.github.io/`
- **GTM Container ID**: `GTM-WJJJ7WTM` (installed in `index.html` `<head>` and `<body>`)
- **GA4 Measurement ID**: `G-ZQHN18CH65` (Data Stream ID `16602453764`)
- **Installed Date**: 2026-12-21

## Next 3 Steps inside GTM (`tagmanager.google.com`)
1. **Tags → New → Google Tag**:
   - Tag ID: paste your `G-XXXXXXXXXX` Measurement ID
   - Trigger: `Initialization - All Pages`
   - Save as `GA4 - Config`
2. **Track Email Clicks (`mailto:`)** (optional first custom event):
   - Trigger: `Just Links` → `Some Link Clicks` → `Click URL` contains `mailto:`
   - Tag: `Google Analytics: GA4 Event` → Event Name `email_click`
3. Click **Submit → Publish** in the top-right of GTM so changes go live!

## Note on Timezone
In GA4 Property settings, Austin, TX is **`(GMT-06:00) 芝加哥时间 / Chicago Time`** (Central Time).
