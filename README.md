# RICHU UNIVERSE — Where Creativity Has No Limits

Official creative digital platform built with pure **HTML5, CSS3, Vanilla JavaScript (ES6+), Three.js, GSAP/ScrollTrigger, and Supabase**.

> **Explore. Create. Experience.**

Zero frontend frameworks. Zero build step required.

---

## Live Routes

### Public Website (No Account Required)
| Route | Description |
| --- | --- |
| **`/`** | Official **RICHU UNIVERSE** Homepage (Immediate introduction, 4 direct category buttons, 4-quadrant preview mosaic, Midnight/Violet/Blue/Cyan 3D cosmic landscape, `WHAT CAN YOU EXPLORE?`, Community, Final Portal, full footer) |
| **`/explore/`** | Creative Universe Dashboard (Hero, Featured, Categories, Trending, Latest, Recently Viewed, Studio Insights) |
| **`/animations/`** | Public Animations Library (11 dynamic categories, debounced search, filters, sort, pagination, isolated sandbox previews) |
| **`/animations/:slug`** | Dedicated Animation Detail Page (Play/Pause/Restart/Fullscreen preview, syntax-highlighted source code viewer, downloads, anonymous likes, moderated comments) |
| **`/websites/`** | Websites Library (Honest Coming Soon state ready for Supabase publishing) |
| **`/3d-models/`** | 3D Models Library with live interactive **Three.js** showcase viewer (orbit/zoom/wireframe/reset) |
| **`/games/`** | Web Games Library (Honest Coming Soon state ready for isolated sandbox publishing) |
| **`/favorites/`** | Local browser Favorites (`LocalStorage`) |
| **`/recently-viewed/`** | Max-10 deduplicated viewing history (`LocalStorage`) |
| **`/about/`** | Platform architecture overview |
| **`/contact/`** | Configurable contact page (add `BRAND_CONFIG.contactEmail` in `js/config.js`) |
| **`/privacy/`** | Practical Privacy Policy |
| **`/terms/`** | Practical Terms of Service |
| **`/404.html`** | Custom branded 404 Error Page |
| **`/design-system.html`** | Design Tokens & Visual System Reference |

### Private Administration (Never Linked Publicly)
- **`/admin/`** → Session-checked redirect to `/admin/login/` or `/admin/dashboard/`
- **`/admin/login/`** → Authorized administrator email/password login only (NO public signup)
- **`/admin/dashboard/`** → Complete 18-module Control Center (Overview, Content Manager, Upload Centre, Animations, Websites, 3D Models, Web Games, Categories, Comments & Moderation, Visitor Activity, Homepage Editor, Featured Content, Downloads, Storage Manager, Website Settings, Admin Management, Audit Logs, Backup & Restore)

---

## Brand Assets (`assets/images/`)
- `favicon.svg` — Official cosmic orbital "R" favicon
- `logo-icon.svg` — Compact monogram icon
- `logo-horizontal.svg` — Main horizontal `RICHU UNIVERSE` lockup
- `logo-admin.svg` — Private `RICHU CONTROL` admin mark
- `og-card.svg` — Social sharing Open Graph card

---

## Official Colour Palette
- Midnight: `#0B1020` · Deep Navy: `#11172A` · Elevated Surface: `#171D35` · Secondary Surface: `#202945`
- Electric Violet: `#7657E8` · Bright Violet: `#967CFF` · Electric Blue: `#3985FF` · Cyan: `#54D6E8`
- Soft White: `#F4F5FF` · Secondary Text: `#A5AEC7` · Muted Text: `#747F9C`
- Glass Surface: `rgba(255,255,255,0.045)` · Glass Border: `rgba(255,255,255,0.10)`

---

## Local Development

Run the included zero-dependency static server (recommended — supports clean `/animations/:slug`, `/admin/*`, and custom `404.html` rewrites):

```bash
node scripts/serve.mjs
```

Then open `http://127.0.0.1:4173`. You can override the port with `PORT=3000 node scripts/serve.mjs`.

Alternative static preview:

```bash
npx serve .
```

---

## Deployment Notes

- **Vercel:** Included [`vercel.json`](vercel.json) configures clean `/animations/:slug` and `/admin/*` rewrites plus baseline security headers.
- **Netlify / Cloudflare Pages:** Included [`_redirects`](_redirects) configures the same clean rewrites and `404.html` fallback.
- **GitHub Pages:** Pages and asset links use root-relative paths (`/css/...`, `/js/...`, `/assets/...`). GitHub Pages works directly on a **custom root domain** or `username.github.io` user site. If deploying to a project subpath (`username.github.io/repo-name/`), convert root-relative paths or deploy on Netlify/Vercel/Cloudflare Pages instead. Note also that GitHub Pages does not support server-side `/animations/:slug` rewrites, so links use `/animations/detail.html?slug=...`.

---

## Environment Variables

Copy `.env.example` only for local Supabase CLI / Edge Function reference. Never commit `.env` files or place `SUPABASE_SERVICE_ROLE_KEY` in frontend code.

---

## Supabase Backend Setup

1. Create a Supabase project and **disable public signups** under **Authentication → Providers → Email**.
2. Execute SQL migrations in order via Supabase SQL Editor:
   - `supabase/migrations/001_stage4_schema.sql`
   - `supabase/migrations/002_stage4_rls_storage.sql`
   - `supabase/migrations/003_stage5_admin_control_center.sql`
   - `supabase/migrations/004_update_richu_branding.sql` *(only needed if `001`–`003` were already run earlier)*
3. Deploy Edge Functions:
   ```bash
   supabase functions deploy submit-comment
   supabase functions deploy toggle-like
   supabase functions deploy record-download
   ```
4. Provision the initial Owner account manually in **Authentication → Users**, then run:
   ```sql
   INSERT INTO public.admin_profiles (user_id, role, is_active)
   VALUES ('<AUTH_USER_UUID>', 'owner', true);
   ```
5. Insert your public **URL** and **ANON** key in `js/services/supabase-config.js` (**never** put the `SERVICE_ROLE_KEY` in frontend code).

---

## Remaining Owner Actions Before Public Launch
- Supply real `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `js/services/supabase-config.js`.
- Replace placeholder domain `https://YOUR-DOMAIN.EXAMPLE` inside `robots.txt` and `sitemap.xml`.
- Add your real YouTube/Instagram URLs and contact email inside `js/config.js`.
- Review `privacy/index.html` and `terms/index.html` for your jurisdiction.
- See `THIRD_PARTY_LICENSES.md` for open-source library and font attributions.
