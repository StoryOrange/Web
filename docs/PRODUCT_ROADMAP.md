# StoryOrange — product decisions and release checklist

## Strengths retained from the reference
- StoryCore-inspired reader with chapter navigation, related stories, desktop chapter rail and mobile layout.
- Supabase-backed published story/chapter data, saved stories, reading tools and view-event tracking.
- Six ad placements: home top/inline/bottom and story top/inline/bottom.
- Optional rewarded-ad integration kept separate from ordinary display ads; unlock is granted only after the ad provider confirms reward completion.
- Existing About, Blog, Contact, Terms and Privacy pages.

## Improvements in this package
- Rebranded user-facing UI to StoryOrange while retaining existing Supabase identifiers and project connection.
- Added favicon and web manifest; improved mobile viewport handling.
- Added responsive ad container rules, safe-area spacing and reduced-motion support.
- Kept ad slots hidden until valid publisher and slot IDs are configured; no placeholder ads are shown.
- Added clearer launch checklist and security caveats.

## Recommended next additions (prioritized)
1. **Server-side chapter access (P0):** move locked chapter delivery behind a Supabase Edge Function or authenticated entitlement check. Current browser queries can expose published chapter payloads and local unlock state is not a secure paywall.
2. **Consent and privacy (P0):** implement a compliant consent-management platform for the actual ad vendors/regions before enabling personalized ads.
3. **Ad experiments (P1):** compare viewability, revenue per session, bounce rate and reading completion by placement/device. Do not add ads inside paragraphs or close to chapter navigation/unlock controls.
4. **Reader accounts and sync (P1):** synchronize bookmarks and reading progress across devices using authenticated user profiles.
5. **Search and discovery (P1):** server-side search, tags, series pages, reading history and recommendations.
6. **Performance (P1):** image resizing/WebP/AVIF, lazy loading, pagination and cache headers.
7. **Accessibility/localization (P2):** keyboard focus states, contrast audit, Vietnamese interface and translated metadata.

## Remove or avoid
- Do not show empty ad boxes or test placeholders to visitors.
- Do not place ads between every short paragraph, beside the sticky unlock button, or over navigation controls.
- Do not treat a client-side/localStorage unlock as payment or authorization.
- Do not put service-role keys, OpenAI keys, ad secrets or private credentials in this repository.
- Do not fabricate analytics metrics; only report events actually recorded.

## Ad placement guidance
- Desktop: reserve a responsive leaderboard/banner area near the home content and a maximum-width inline slot between story sections; keep the reading column uncluttered.
- Mobile: use responsive in-flow units, one placement at a time around natural content breaks, and avoid sticky ads that compete with reading controls.
- Disable a placement if it harms reading completion or causes accidental taps. Confirm layout with real ad test inventory on small phones and large desktop screens.

## Launch checklist
- Replace AdSense and Google Ad Manager placeholders only after publisher approval.
- Configure the actual consent flow and update Privacy/Terms to describe real data processing.
- Test on 360px, 390px, 768px, 1024px and 1440px widths.
- Verify Supabase RLS, published-only reads, XSS sanitization, and that protected content is not returned to anonymous clients.
- Test keyboard navigation, empty/error/loading states and ad-blocked behavior.
