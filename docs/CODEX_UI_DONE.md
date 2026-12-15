# TrueBulkBill AU · Bilingual UI overhaul

15 December 2026 · Local production build verified

## What changed

- Both languages now use a light porcelain and sage palette, Plus Jakarta Sans, Newsreader, CJK system fallbacks, a custom neighbourhood illustration, active navigation and a route-preserving language switch.
- Search and GPS are visible on arrival. Keyboard-accessible suburb and postcode suggestions use the local index. Live results, removable filters, reset, mobile filters and list/map views use the existing API. Source dates and counts come from dataset statistics. Website checks are separate from patient-reported fees.
- Clinic cards emphasise billing status, distance, available services, booking and calls. Full billing notes stay on detail pages. State, suburb, category, clinic, calculator and open-data views share typography and navigation.
- The fee form retains the native dialog, closedby fallback, fieldsets, validation, focus styling and scroll containment. The updated 1080 × 1350 PNG includes a locally generated QR code via qrcode-generator and a language-specific suburb link.
- Maps group overlapping targets, expose clinic lists from clusters and support keyboard navigation. The header and footer use lightweight state metadata, avoiding a client import of the complete clinic directory.

## Map configuration

Unkeyed Voyager returned an “API KEY REQUIRED” watermark during browser testing. Set NEXT_PUBLIC_CARTO_API_KEY to a domain-restricted [CARTO basemap key](https://www.carto.com/basemaps/apikey/index.html) before building to enable Voyager. The current build uses muted [OpenStreetMap Standard](https://operations.osmfoundation.org/policies/tiles/) tiles with attribution. Review tile usage limits before high-volume rollout. Keyed Voyager was not tested.

## Verification

- Ran npm run typecheck && npm run build from web. Both exited 0 with zero TypeScript or build errors. All 429 static pages generated.
- Chromium smoke-tested both locales for home, Victoria, Box Hill, GP category, clinic detail, calculator and open data. Checked language switching, headings and layouts, keyboard and pointer search, simulated GPS, filters, map popups, fee inputs, Escape dismissal and calculator output. Check-in submission used a mocked response to avoid writing patient reports.
- Automated axe WCAG A/AA checks returned zero violations across 20 sampled page and interaction states. These checks are not a full accessibility certification. Inspected responsive layouts from 320 to 1360 px.
- Both downloaded PNGs measured 1080 × 1350 and decoded to the correct English and Chinese Box Hill URLs.
- Verified hreflang links and parsed existing JSON-LD on sampled routes. The three API GET routes, robots.txt and sitemap.xml returned HTTP 200. No changes to API handlers or route metadata. All three clinic JSON files retained their original matching SHA-256 checksum.
