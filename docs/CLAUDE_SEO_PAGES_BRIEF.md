# Claude (Fable 5.2 high) — Bilingual Australian SEO Pages Build Brief (`TrueBulkBill AU`)

## Objective
Add high-converting, **non-spammy, E-E-A-T-compliant bilingual (English + Chinese) SEO landing pages** to `/Users/hanma/Developer/truebulkbill/web` targeting our live **DataForSEO Australia** low-KD (`KD 2–9`, 400k+/mo cluster) keywords — backed **100% by our real 4,088-clinic dataset** (`src/lib/clinics.ts`) and matching the exact **light porcelain & sage editorial design system** (`src/app/globals.css`, `HomeView.tsx`, `StateView.tsx`, `ClinicCard.tsx`, `ClinicMap.tsx`, `src/lib/i18n.ts`).

## Live DataForSEO Australia Keyword Targets (Verified 15 Dec 2026)
1. **8 Capital City Hubs (`/city/[city]` & `/zh/city/[city]`):**
   - Slugs: `melbourne`, `sydney`, `brisbane`, `perth`, `adelaide`, `canberra`, `hobart`, `darwin`
   - Targets: `bulk billing doctors melbourne` (KD 2), `bulk billing doctors canberra` (1,600/mo), `bulk billing doctors act` (1,600/mo), `bulk billing gp sydney / brisbane / perth / adelaide / hobart / darwin` + Chinese equivalents (`墨尔本 bulk billing gp`, `悉尼 免费家庭医生`, `布里斯班 免费gp`, `珀斯 / 阿德莱德 / 堪培拉 / 霍巴特 / 达尔文`).
   - Data logic: Use `haversineKm` from each capital city's CBD coordinates (defined in `STATE_META` or a clean `CITY_META` map in `src/lib/cities.ts`) with a **25 km metro radius** to compute real metro totals (`total`, `gpCount`, `uccCount`, `mriCount`, `weekendCount`, `chineseCount`, `onlineBookingCount`), top metro suburbs linking to `/[state]/[suburb]`, interactive `<ClinicMap>`, top 24 closest clinics `<ClinicCard>`, and rich city-specific **FAQPage + BreadcrumbList + ItemList JSON-LD**!

2. **5 High-Intent National Specialty & Filter Landing Pages (EN + ZH):**
   - **`/bulk-billing-mri` & `/zh/bulk-billing-mri`**
     - Targets: `bulk billing mri` (4,400/mo), `mri bulk billing` (4,400/mo), `bulk billing mri near me` (2,400/mo, KD 6).
     - Backed by all **421 real Medicare-eligible MRI units** (`category === "mri-imaging"`), grouped by state + top suburbs + clear honest explanation of Medicare MRI referral bulk-billing rules (GP vs specialist referrals, LSPN licence).
   - **`/medicare-urgent-care-clinics` & `/zh/medicare-urgent-care-clinics`**
     - Targets: `medicare urgent care clinic near me`, `urgent care bulk billing`, `免费急诊 ucc`.
     - Backed by all **137 real 100% bulk-billed Federal Medicare Urgent Care Clinics** (`category === "urgent-care"`), grouped by state + "When to go to a Medicare UCC vs Hospital Emergency (000)" clear medical-safety comparison table.
   - **`/weekend-bulk-billing-gp` & `/zh/weekend-bulk-billing-gp`**
     - Targets: `weekend bulk billing gp`, `7 day bulk billing medical centre`, `saturday / sunday bulk billing doctor`, `周末营业 bulk billing gp`.
     - Backed by all **712 website-verified weekend / 7-day bulk billing clinics** (`openWeekends === true`), filterable/grouped by state + showing `Open 7 Days` / `Sat & Sun` / `HotDoc` direct links.
   - **`/mandarin-cantonese-bulk-billing-gp` & `/zh/mandarin-cantonese-bulk-billing-gp`**
     - Targets: `chinese speaking bulk billing gp`, `mandarin bulk billing doctor melbourne / sydney / brisbane`, `澳洲中文 bulk billing 家庭医生`.
     - Backed by all **99 website-verified Mandarin/Cantonese bulk billing clinics** (`speaksChinese === true`), grouped by state + quick links to Australia's major Chinese-community suburbs (`Box Hill`, `Glen Waverley`, `Clayton`, `Hurstville`, `Burwood`, `Parramatta`, `Sunnybank`, `Perth`, `Adelaide`).
   - **`/guides/what-is-bulk-billing-australia` & `/zh/guides/what-is-bulk-billing-australia`**
     - Targets: `what is bulk billing` (3,600/mo), `what does bulk billing mean` (2,400/mo), `bulk billing meaning` (1,900/mo, KD 2), `bulk billing australia 2026` (8,100/mo), `澳洲 bulk billing 是什么 / 怎么报销`.
     - Authoritative, plain-English & plain-Chinese consumer guide explaining:
       1. Bulk Billing vs Mixed Billing vs Private Billing (with clear visual comparison table);
       2. The **1 November 2025 BBPIP (Bulk Billing Practice Incentive Program)** — why 3,337+ clinics now bulk bill 100% of eligible Medicare visits;
       3. How to avoid surprise gap fees (questions to ask reception before booking + checking MBS Item 23 / 36);
       4. Medicare Urgent Care Clinics (UCC), Medicare MRI referrals, Child Dental Benefits Schedule (CDBS), and Mental Health Treatment Plans;
       5. Rich `Article` + `FAQPage` + `BreadcrumbList` JSON-LD + internal links to `/tools/gap-fee-calculator`, `/city/melbourne`, `/city/sydney`, `/city/brisbane`, etc.

3. **Internal Linking & Sitemap Integration (CRITICAL FOR GOOGLE INDEXING):**
   - Update `src/app/sitemap.ts` to include ALL 8 capital city pages + ALL 5 new national SEO pages in BOTH English & Chinese (26 new high-priority bilingual URLs with `hreflang` alternates!).
   - Add clean, subtle internal links to these new Capital City hubs & Guides inside `HomeView.tsx` (e.g., compact "Browse by major city" / "Guides & Care Hubs" section) AND `SiteFooter.tsx` so Google crawlers discover every new page within 1 click from `/` and `/zh`!
   - Wire the 4 Editorial Care Service cards on `HomeView.tsx` so clicking **Urgent Care** links straight to `/medicare-urgent-care-clinics`, **MRI & PET** links straight to `/bulk-billing-mri`, **Bulk Billing GPs** links straight to `/weekend-bulk-billing-gp` or `/city/melbourne`, etc.

## Strict Legal, Trust & Engineering Guardrails (DO NOT VIOLATE)
1. **NON-GOVERNMENT DISCLAIMER:** NEVER describe TrueBulkBill AU as an "official Medicare registry" or "government site". Always describe TrueBulkBill AU as an **independent free directory** sourced from **public Australian Department of Health & Healthdirect datasets**.
2. **ZERO FABRICATED DATA:** Every clinic count, clinic card, suburb count, and MBS figure MUST be computed dynamically from `src/lib/clinics.ts` (`ALL_CLINICS`, `ALL_SUBURBS`, `DATASET_STATS`) — never hardcode stale numbers!
3. **PRESERVE ALL EXISTING ROUTES & ACCESSIBILITY:** Keep every existing route, API route, `hreflang` (`buildAlternates` / `buildZhAlternates`), Modern Web Guidance patterns, and light porcelain/sage design tokens intact. Do NOT add heavy dependencies.
4. **REUSE EXISTING IMAGES CLEANLY:** You may use the 6 optimized photos already in `/public/images/` (`hero-au-clinic.jpg`, `service-gp-consult.jpg`, `service-urgent-care.jpg`, `service-mri-imaging.jpg`, `service-mental-health.jpg`, `community-australia.jpg`) with explicit `width={1200} height={900}` and `aspect-[4/3]` / `object-cover` where helpful.
5. **VERIFICATION REQUIRED BEFORE FINISHING:**
   - Run `cd /Users/hanma/Developer/truebulkbill/web && npm run typecheck && npm run build` and verify **0 TypeScript errors and 0 build errors**.
   - Write a crisp summary of all added routes, SEO metadata, structured data, and build output to `/Users/hanma/Developer/truebulkbill/docs/CLAUDE_SEO_DONE.md`.
