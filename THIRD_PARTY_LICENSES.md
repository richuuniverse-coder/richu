# Third-Party Licenses & Attribution

This document distinguishes between original **RICHU UNIVERSE** work, third-party open-source libraries, web fonts, and user-uploaded content.

## Original Content
- All **RICHU UNIVERSE** brand marks (`assets/images/favicon.svg`, `logo-icon.svg`, `logo-horizontal.svg`, `logo-admin.svg`, `og-card.svg`), original layout architecture, custom GLSL shaders, CSS design tokens, and sample animation studies are original works created for RICHU UNIVERSE.

## Third-Party Open-Source Libraries (Vendored in `js/vendor/`)

### Three.js (`r170`)
- **File:** `js/vendor/three.module.min.js`
- **Source:** https://github.com/mrdoob/three.js
- **License:** MIT License (Copyright 2010–2024 Three.js Authors)
- **Header Retained:** Yes — SPDX license header preserved intact inside the minified module.

### GSAP (`3.12.5`) & ScrollTrigger
- **Files:** `js/vendor/gsap.min.js`, `js/vendor/ScrollTrigger.min.js`
- **Source:** https://gsap.com / https://github.com/greensock/GSAP
- **License:** GreenSock Standard "No Charge" License (see https://gsap.com/licensing/ for commercial terms if charging end users directly).
- **Header Retained:** Yes — copyright/license comments preserved intact inside the minified bundles.

## Web Fonts (Loaded via Google Fonts)
- **Space Grotesk** — SIL Open Font License 1.1 (OFL-1.1), designed by Florian Karsten.
- **Inter** — SIL Open Font License 1.1 (OFL-1.1), designed by Rasmus Andersson.
- **Manrope** — SIL Open Font License 1.1 (OFL-1.1), designed by Mikhail Sharanda.

## Backend Infrastructure (Owner-Configured)
- **Supabase** — Apache-2.0 open-source components; owner provisions project credentials and complies with Supabase Terms of Service.

## User-Uploaded & External Content
- Animations, websites, 3D models, images, videos, and games uploaded later through the private `/admin` portal retain their respective creators' rights and licenses. Do not remove required third-party attributions when uploading assets.
