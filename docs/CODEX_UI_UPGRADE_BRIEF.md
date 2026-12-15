# Codex (GPT-6.3-Astra) UI/UX Overhaul Brief — TrueBulkBill AU

## Goal
Elevate `/Users/hanma/Developer/truebulkbill/web` (Next.js 16 + React 19 + Tailwind CSS v4) into a **high-trust, premium, mainstream consumer healthcare product** (reference craft bar: **One Medical + Apple Health + GOV.UK clarity + Stripe editorial precision**) across BOTH **English (`/`)** and **Chinese (`/zh`)** versions covering **All Australia**.

## Core UX & Aesthetic Principles (Non-Negotiable)
1. **Daylight-First Civic Healthcare Trust (Kill Generic Dark SaaS Banner):**
   - Replace the heavy dark-green hero slab with a **bright, calm, authoritative light-mode editorial healthcare aesthetic**: warm porcelain canvas (`#fafaf8` / `#f7f8f6`), crisp pure-white cards with subtle hairline borders, deep Medicare clinical teal/emerald (`#0b5d47` / `#064e3b`) reserved for primary CTAs & verified `$0 Bulk Billing` trust signals, muted sage tints (`#eff6f3`), and calm warm slate typography (`#0f172a` / `#475569`).
   - Load refined fonts via `next/font/google` in `src/app/layout.tsx` (e.g., `Plus_Jakarta_Sans` for clean UI & `Newsreader` or `Instrument_Serif` for calm editorial headings where appropriate, keeping crisp CJK system fallbacks `PingFang SC`, `Hiragino Sans GB`, `Microsoft YaHei` for `/zh`).
2. **Mainstream Consumer "Find a Doctor in 3 Seconds" UX (`NearMeFinder.tsx` & `HomeView.tsx`):**
   - **Above-the-fold Search First:** Sick/stressed Australians & families landing on `/` or `/zh` must immediately see the **Search Bar (Suburb / Postcode / Clinic) + 1-click "Near Me (GPS)" button** right inside the calm hero — NO scrolling past giant decorative boxes to search!
   - **Instant Suburb/Postcode Typeahead:** Add lightweight client-side autocomplete suggestions (e.g., querying `/api/clinics` or using a compact pre-passed list of popular suburbs/postcodes) OR clean instant search feedback + clear active filter pills + clear "Reset filters" button.
   - **Trust Provenance Bar:** Directly below the hero search, show a refined, calm, newspaper-grade trust strip: Official Australian Dept of Health + Healthdirect data · Synced date · `4,088` clinics across `1,892` suburbs · `2,198` clinic websites verified · Zero lead-gen spam / Zero hidden fees.
3. **Scannable, High-Trust Clinic Cards (`ClinicCard.tsx`):**
   - Right now every clinic card repeats the same long 2-line boilerplate sentence (`"Registered on the Australian Government's official Bulk Billing GP Finder..."`), making lists noisy.
   - Redesign `ClinicCard.tsx` for **3-second consumer scanning**:
     - Crisp status badge (`✓ 100% Bulk Billing · $0 Gap` / `★ Free Medicare Urgent Care` / `ℹ Medicare MRI · Confirm Gap`), distance pill (`0.3 km`), and subtle verified feature pills (`Mandarin / Cantonese`, `Open Weekends` / `7 Days`, `Accepting New Patients`).
     - Strong clinic name typography, clean address with subtle icon, compact 1-line billing/source summary (move verbose policy text to the clinic detail page!).
     - Clean, balanced action column: Prominent primary button (`Book via HotDoc` / `在线预约 (HotDoc)` when available, else `Call (03) ...`), crisp secondary action row (`Phone` / `Website` / `Verify Gap` / `Map`).
4. **Premium Map Tiles & Popups (`ClinicMap.tsx`):**
   - Upgrade Leaflet tile layer from cluttered raw OpenStreetMap default tiles to clean, refined **CartoDB Voyager** (`https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png` with OpenStreetMap + CARTO attribution — free, zero API key, dramatically cleaner & more legible for healthcare maps!).
   - Polish map header bar, legend dots, and popup HTML card styling.
5. **Cohesive Polish Across ALL Pages (Both EN & ZH):**
   - `SiteHeader.tsx` & `LanguageToggle.tsx`: Sleek, calm, single-row desktop header with clean mobile wrap, refined brand mark, clear active-route indicator, crisp `EN | 中文` pill toggle.
   - `StateView.tsx`, `SuburbView.tsx`, `SuburbCategoryView.tsx`, `ClinicDetailView.tsx`, `CalculatorView.tsx`, `OpenDataView.tsx`, `SiteFooter.tsx`: Unified visual language, generous breathing room, crisp cards, refined tables, and clear "Why trust this data?" provenance badges.
   - `CheckInDialog.tsx`: High-trust anonymous Gap-Fee Verification section & native `<dialog>` modal with refined spacing and clear visual feedback.
   - `ShareSuburbCard.tsx`: Upgrade the canvas-rendered 1080×1350 PNG card so it looks like a museum-grade editorial infographic (clean ivory/emerald card layout, crisp hierarchy, QR-style URL footer) for both English & Chinese (小红书/微信).

## Strict Engineering Guardrails (DO NOT BREAK)
- **Preserve ALL routes & bilingual SEO:** `/`, `/zh`, `/[state]`, `/zh/[state]`, `/[state]/[suburb]`, `/zh/[state]/[suburb]`, `/[state]/[suburb]/[category]`, `/zh/[state]/[suburb]/[category]`, `/clinic/[slug]`, `/zh/clinic/[slug]`, `/tools/gap-fee-calculator`, `/zh/tools/gap-fee-calculator`, `/open-data`, `/zh/open-data`, `/sitemap.xml`, `/robots.txt`, `/api/clinics`, `/api/stats`, `/api/checkins`.
- **Preserve `hreflang` alternates & JSON-LD structured data** on every page.
- **Preserve Modern Web Guidance accessibility standards:**
  - Native `<dialog>` WITHOUT `role="dialog"` or `aria-modal`, keep `overscroll-behavior: contain` on `dialog:modal` & `dialog::backdrop`, keep `closedby="any"` + fallback.
  - Semantic `<search>`, `<form>`, `<fieldset>`, `<legend>`, `:user-invalid`, WCAG-safe `clamp()` typography, >=48px touch targets, visible `:focus-visible` outlines.
- **Do NOT fabricate clinic data** or modify `data/clinics.json`.
- **Verification before completion:**
  1. Run `cd /Users/hanma/Developer/truebulkbill/web && npm run typecheck && npm run build` and ensure **0 TypeScript errors and 0 build errors**.
  2. Write a concise summary of all UI/UX upgrades made to `/Users/hanma/Developer/truebulkbill/docs/CODEX_UI_DONE.md`.
