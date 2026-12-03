# StoryOrange — Web reader

Responsive static reader for GitHub Pages, connected to the existing Supabase project.

## Features retained
- StoryCore-inspired reader, responsive chapter list, previous/next chapter navigation and related stories.
- Supabase story/chapter integration, saved stories, reader tools and view-event tracking.
- Six configurable ad positions, separate optional rewarded-ad flow.
- About, Blog, Contact, Terms and Privacy pages.

## Configuration
Edit `assets/supabase-config.js`. Replace the AdSense publisher/slot placeholders and Google Ad Manager rewarded unit only after the relevant publisher accounts are approved. Never place service-role keys or private API secrets in browser code.

Ad slots remain hidden until valid publisher and slot IDs are configured. Review `docs/PRODUCT_ROADMAP.md` before launch.

## Important security limitation
This GitHub Pages frontend is not a secure paywall. The current client fetches published chapter rows and stores unlock state locally. A visitor may inspect network responses. Before selling access or promising protected chapters, move chapter delivery and entitlement checks to a Supabase Edge Function/server-side endpoint and ensure anonymous SELECT policies do not expose protected content.

## Deploy
Upload the contents of this ZIP to the Web repository root and enable GitHub Pages. Keep `.nojekyll`. Test both desktop and mobile layouts after deployment.
