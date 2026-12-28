# GitHub & Cloudflare Deployment Setup

Architecture overview for `jasonwu-studio.com` and private preview deployments.

## 1. Public Studio Website (GitHub Pages)
- **Local path:** `D:\JasonWuWebsite`
- **Repository:** `https://github.com/fateocell-glitch/fateocell-glitch.github.io.git` (`Public`, branch `main`)
- **Custom domain:** `https://jasonwu-studio.com/` (configured via `CNAME`)
- **DNS provider:** Cloudflare
- **Auto-deploy:** Push to `main` → GitHub Pages builds automatically (~30–60s).
- **Rule:** Never place private client demos, client names, or unlisted preview links in this public repository.

## 2. Private Client Previews (Cloudflare Workers + Private Repo)
- **Local path:** `D:\client-demos`
- **Repository:** `https://github.com/fateocell-glitch/client-demos.git` (`Private`, branch `main`)
- **Cloudflare Worker project:** `jw-client-demos` (configured via `wrangler.jsonc` with `assets.directory: "."`)
- **Custom subdomain:** `https://demo.jasonwu-studio.com/` (Cloudflare Custom Domain → Production)
- **Auto-deploy:** Push to `main` in `D:\client-demos` → Cloudflare automatically runs `npx wrangler deploy`.
- **Root privacy guard:** `index.html` shows a minimal private host card with no links to client folders.
- **Crawler protection:** `_headers` sends `X-Robots-Tag: noindex, nofollow, noarchive`, `Referrer-Policy: no-referrer`, and `X-Frame-Options: DENY`.
- **GitHub authorization:** Scoped to `Only select repositories` → `client-demos`.

## 3. Adding a New Client Demo
1. Create a folder under `D:\client-demos\<client>-<random-suffix>\index.html` (avoid guessable paths).
2. Add `<meta name="robots" content="noindex, nofollow" />` inside the HTML `<head>`.
3. Commit and push to `origin main` inside `D:\client-demos`.
4. Share `https://demo.jasonwu-studio.com/<client>-<random-suffix>/` directly with the client.

## 4. UI / Navbar Convention
- Keep floating glass navbars as `position: relative` (not `position: sticky`) so they never overlap scrolled content on desktop or mobile viewports.

## 5. Future Full-Stack App Stack
- **Mobile App:** React Native (Expo) for single-codebase iOS & Android builds (TestFlight / APK / Google Play).
- **Backend Options:** Supabase (Auth, PostgreSQL with RBAC/RLS, Storage) or Cloudflare Workers + D1 + R2.
