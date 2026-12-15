# Claude: bilingual SEO landing pages — done

**Date:** 15 Dec 2026 · **Data sync:** 2026-12-15 (`DATASET_STATS.dataDate`) · **Brief:** `docs/CLAUDE_SEO_PAGES_BRIEF.md`

**What a visitor comes here to do:** someone searching "bulk billing doctors melbourne", "bulk billing mri" or "澳洲 bulk billing 是什么" lands on a page that answers the question and lists real nearby clinics, so they can book or walk in without a surprise gap fee.

## Result

- **26 new URLs** (13 English + 13 Chinese), all statically prerendered, all in `sitemap.xml` with hreflang alternates.
- `npm run typecheck && npm run build` (final run, after all edits): **0 TypeScript errors, 0 build errors**, 459/459 static pages. The pre-change count was not observed directly. Derivation: Codex recorded 429 pages, another tab added `/privacy` and `/terms` in both locales (+4), and these pages add 26. 429 + 4 + 26 = 459.
- Route manifest diff against the pre-change build: **no routes lost**.
- Every count on these pages is computed from `src/lib/clinics.ts` (`ALL_CLINICS`, `ALL_SUBURBS`, `DATASET_STATS`) at build time. A grep of the new source for `4,088|3,337|421|712|137|99|2,198|830` returns nothing.

## Routes added

| EN route | ZH route | Content (counts from dataset at build) |
|---|---|---|
| `/city/[city]` × 8 (melbourne, sydney, brisbane, perth, adelaide, canberra, hobart, darwin) | `/zh/city/[city]` × 8 | Clinics within 25 km of the CBD (haversine from `STATE_META` capital coords). Stat tiles: GP / UCC / MRI / weekend / Mandarin-Cantonese / online booking; zero tiles hidden. Interactive `<ClinicMap>`. The 24 closest clinics of any category as `<ClinicCard>`s (GP, UCC, MRI/PET and others, each with its own billing label). Top 24 metro suburbs linking to `/[state]/[suburb]`. "More ways to find care" links to the hubs, anchored to that state. Unknown slugs return 404 (`dynamicParams = false`). |
| `/bulk-billing-mri` | `/zh/bulk-billing-mri` | All 421 Medicare-eligible MRI sites grouped by state, plus the top 18 suburbs (linking to the existing `/[state]/[suburb]/bulk-billing-mri`). Explains when an MRI is bulk billed: referral needed, limited GP referrals vs specialist referrals, LSPN, provider sets the fee. Never claims the 421 sites are bulk billed. |
| `/medicare-urgent-care-clinics` | `/zh/medicare-urgent-care-clinics` | All 137 Medicare UCCs grouped by state. Top-of-page 000 alert. GP vs UCC vs Emergency/000 comparison table. "UCC can help with" and "Call 000 for" lists, quoted from health.gov.au *When to visit a Medicare UCC* (updated 2 Oct 2026). |
| `/weekend-bulk-billing-gp` | `/zh/weekend-bulk-billing-gp` | All 712 `openWeekends` clinics grouped by state (620 GP + 89 UCC + 3 women's health, shown as computed). In each state, 7-day clinics are sorted first, then clinics with booking links. Rows show *Open 7 days* / *Sat & Sun* / *Saturday* / *Sunday* chips and *Book via HotDoc/AutoMed/HealthEngine* links. A note explains the flags come from the 2,198 websites we could read. |
| `/mandarin-cantonese-bulk-billing-gp` | `/zh/mandarin-cantonese-bulk-billing-gp` | All 99 `speaksChinese` clinics grouped by state, with Mandarin/Cantonese chips. Chinese-community suburb tiles (Box Hill, Glen Waverley, Clayton, Melbourne CBD, Hurstville, Burwood, Parramatta, Sydney CBD, Sunnybank, Brisbane City, Perth, Adelaide), each showing its real clinic count and Chinese-listing count. |
| `/guides/what-is-bulk-billing-australia` | `/zh/guides/what-is-bulk-billing-australia` | Consumer guide covering: (1) bulk vs mixed vs private billing comparison table; (2) the 1 Nov 2025 BBI expansion and BBPIP (12.5% quarterly incentive split GP/practice, MyMedicare, NHSD listing). Our directory count is labelled "our copy, not an official national total".; (3) avoiding gap fees: questions for reception, Item 23 vs Item 36 described without dollar amounts, link to the calculator; (4) UCC, MRI, CDBS (no cap amount, because it is indexed every 1 Jan) and Better Access; (5) cited government sources. Includes city links. |

## SEO metadata

- Titles and descriptions come from `src/lib/seo-meta.ts` and embed live counts plus `DATA_YEAR` (taken from `dataDate`), e.g. *"Bulk Billing Doctors in Melbourne VIC: 381 GPs & 12 Urgent Care Clinics (2026)"* and *"墨尔本 Bulk Billing 免费家庭医生 (GP)：381 家全额报销诊所 (2026)"*.
- `alternates` use the existing `buildAlternates` / `buildZhAlternates`. Verified on all 26 pages: canonical is self, and the alternates are `en-AU`, `zh-Hans-AU` and `x-default`.
- `sitemap.ts` now adds `bilingualEntry()` for the 8 city paths and 5 hub paths (priority 0.9, weekly). That is 26 new `<loc>`s, each with `xhtml:link` hreflang alternates.

## Structured data (JSON-LD, one `@graph` per page; every block on all 26 pages parsed with `JSON.parse`)

| Page | Nodes |
|---|---|
| City hubs | `BreadcrumbList` + `ItemList` of the 24 listed clinics (`MedicalClinic`) + `FAQPage` (5–6 Qs). A question is dropped when its count is zero, e.g. Darwin has no Mandarin/Cantonese question because it has 0 such clinics. |
| UCC, Mandarin/Cantonese | `BreadcrumbList` + `ItemList` of every clinic (137 / 99) + `FAQPage` |
| MRI, Weekend | `BreadcrumbList` + `ItemList` of state sections (421 / 712 clinics are too many to inline) + `FAQPage` |
| Guide | `Article` (with `dateModified`, `citation` URLs, Organization author/publisher; no invented people) + `BreadcrumbList` + `FAQPage` |

Every FAQ in JSON-LD is also rendered visibly on the page from the same array.

## Internal linking

- **HomeView** (`/` and `/zh`): new "Browse by major city" and "Guides & care hubs" section placed after the states grid. All 13 new paths are one click from the homepage.
- The four care cards are rewired: Bulk Billing GPs → `/weekend-bulk-billing-gp`, Urgent Care → `/medicare-urgent-care-clinics`, MRI & PET → `/bulk-billing-mri`, Mental & Women's Health → `/guides/what-is-bulk-billing-australia` (it has the mental health section).
- The ZH MRI card badge changed from "LSPN 官方牌照" to "Medicare 认可": LSPN is a location number, not a licence.
- **SiteFooter:** new 4th column "Major Cities & Guides / 首府城市与指南" with 8 cities and 5 hubs. It imports only the dependency-free `src/lib/cities.ts`, so no clinic data reaches the client bundle (verified: no clinic slug in `.next/static`).
- Every new page ends with the same explore block (minus itself) and an independent-directory disclaimer.
- Link check: all **3,808 distinct internal hrefs** on the 26 pages, `/`, `/zh`, `/nsw` and `/vic/box-hill` return HTTP 200 on a local `next start`.

## Legal / trust guardrails

- Every new page renders `IndependentNote`: "TrueBulkBill AU is an independent free directory, sourced from public Australian Department of Health & Healthdirect datasets … not a government website … call 000". The ZH version is equivalent.
- A grep for `official|registry|官方|government website|政府网站` in the new source finds only negations ("not a government website", "not an official national total").
- No new MBS dollar figures.
- Clinic-side wording follows the data:
  - MRI: "Medicare-eligible, confirm gap".
  - Weekend and Chinese: "website lists…", with the website-check denominator stated.
  - UCC: says they open every day per DoH, and does not imply unflagged UCCs close on weekends.
- No new dependencies. Images reuse `/public/images/*` with `width={1200} height={900}` and `aspect-[4/3] object-cover`. Styling uses the existing porcelain/sage tokens and classes (`hero-title`, `section-title`, `rounded-3xl … ring-slate-200`, emerald/sky/violet stat tiles).

## Files

**Created**

- `web/src/lib/cities.ts`: `CITY_META` from `STATE_META`, `CITY_RADIUS_KM = 25`, `HUB_PAGES`. Client-safe.
- `web/src/lib/seo-data.ts`: metro stats, state grouping, top suburbs. Server only.
- `web/src/lib/seo-meta.ts`: titles, descriptions and alternates.
- `web/src/lib/jsonld.ts`: Breadcrumb, FAQ, ItemList and graph helpers.
- `web/src/components/seo/SeoParts.tsx`: `JsonLd`, `Crumbs`, `HubHeader`, `StatTiles`, `ClinicRows`, `StateGroups` (`<details>` per state plus jump links), `FaqSection`, `IndependentNote`, `ExploreLinks`.
- `web/src/components/views/`: `CityView.tsx`, `MriHubView.tsx`, `UrgentCareHubView.tsx`, `WeekendGpHubView.tsx`, `ChineseGpHubView.tsx`, `BulkBillingGuideView.tsx`.
- `web/src/app/`: `city/[city]/page.tsx`, `bulk-billing-mri/page.tsx`, `medicare-urgent-care-clinics/page.tsx`, `weekend-bulk-billing-gp/page.tsx`, `mandarin-cantonese-bulk-billing-gp/page.tsx`, `guides/what-is-bulk-billing-australia/page.tsx`, and the same six under `web/src/app/zh/`.

**Edited (anchor edits only)**

- `web/src/app/sitemap.ts`
- `web/src/components/views/HomeView.tsx`
- `web/src/components/SiteFooter.tsx`

## Verification output

```
> tsc --noEmit                      (exit 0, no output)
> next build
✓ Compiled successfully
  Finished TypeScript
✓ Generating static pages using 9 workers (459/459)
○ /bulk-billing-mri  ○ /medicare-urgent-care-clinics  ○ /weekend-bulk-billing-gp
○ /mandarin-cantonese-bulk-billing-gp  ○ /guides/what-is-bulk-billing-australia
● /city/[city] (8 paths)  + the same under /zh
```

- Final build, local `next start` on port 3199 (now stopped):
  - all 26 pages returned 200;
  - canonical is self on every page;
  - every page has exactly 3 hreflang alternates (`en-AU`, `zh-Hans-AU`, `x-default`) pointing at the right pair;
  - every JSON-LD block parsed;
  - 3,144 distinct internal hrefs returned 200;
  - `/city/geelong` and `/zh/city/foo` returned 404 (earlier run).
- Rendered counts match an independent Node recount of `clinics.json`. Melbourne: 458 clinics, 381 GP, 12 UCC, 45 MRI, 94 weekend, 15 Chinese, 100 online booking.
- Page weight (gzip): city hubs about 28 KB; UCC 49 KB; MRI 73 KB; weekend 125 KB (712 rows). For comparison, `/nsw` is 43 KB.
- Screenshots checked:
  - Desktop (1440 px): home explore section (EN + ZH), footer, `/city/melbourne`, `/bulk-billing-mri`, `/medicare-urgent-care-clinics`, `/weekend-bulk-billing-gp`, `/zh/mandarin-cantonese-bulk-billing-gp`, ZH guide.
  - Narrow (500 px): `/weekend-bulk-billing-gp`, `/zh/city/darwin`.
  - All saved in the session scratchpad.

## Caveats and follow-ups

1. **The `next start -p 3128` server another tab started (PID 11396) is serving a `.next` that this build replaced.** Restart it to pick up the new pages and assets.
2. **Mobile:** headless Chrome CLI floors the window at about 500 px. At 390 px both new and existing pages clip; at 500 px the new pages render correctly. Check at 375–390 px on a real phone or in DevTools before launch.
3. **Collapsed state sections:** state chips and city "more" links (`/weekend-bulk-billing-gp#vic` etc.) jump to a state's `<details>`, but only the largest state is open by default. Not tested in an interactive browser whether the fragment opens a collapsed section. If it doesn't, add a small client script or open every section.
4. **Search volumes and KDs** in the brief (e.g. "bulk billing mri 4,400/mo") were not re-verified. They do not appear on any page.
5. **Existing copy not touched; worth a look:**
   - `README.md` calls the project an "Official Australian Bulk Billing Open Data Directory". That conflicts with guardrail 1.
   - `layout.tsx` hardcodes 4,088 / 3,337 in its default metadata.
   - Some existing HomeView ZH card text says "官方名录" about the clinic list.
6. The dataset has two "AIMHEALTH MELBOURNE STUDENT MEDICAL CENTRE LONSDALE ST" records at the same address with different phone numbers. Both appear on `/city/melbourne`.
7. Several Chinese-community suburbs show "0 listing Chinese" (e.g. Box Hill), because no website there that we could read mentions Mandarin or Cantonese. This is real data and it is shown honestly; consider re-checking those clinics' websites.
8. The CDBS cap re-indexes every 1 January. The guide avoids stating the amount.

## How to revert

There is no git in this repo, so revert by hand:

1. Delete the created files listed above.
2. Restore the three edited files from the pre-change backups in the session scratchpad (`tbb-backup/`: `sitemap.ts`, `HomeView.tsx`, `SiteFooter.tsx`).
3. Rebuild.
