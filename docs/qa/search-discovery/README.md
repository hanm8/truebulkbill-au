# Search discovery and local directory checks

A suburb with one local service can answer a useful question. Keep it discoverable. Give the service type and, when there is only one match, the name and available contact options. Avoid claiming that a GP is available when the directory only lists a different type of care.

## What belongs in the sitemap

- Include the home page, navigation hubs, guides, selected local GP guides, tool, terms and privacy pages. Include suburbs with at least one located record. Publish both languages with matching reciprocal language links and a default in XML and HTML.
- Include an individual GP profile when patients have a usable address and a phone or booking link, plus current evidence. Accept an active reviewed clinic confirmation, a dated clinic source agreeing with the government listing, or a dated source with specific conditions in both languages. The existing 45-day evidence window applies. The sitemap can revalidate hourly. Refresh the [Melbourne fee evidence](../../MELBOURNE_FEES.md) to keep it current.
- Keep other useful listings accessible by normal links. A sitemap is a discovery hint. Omission does not keep a page out of Search. See [Google's sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).
- Empty results get a crawlable `noindex, follow`. Former localities with genuine nearby options remain accessible. An invalid placeholder suburb returns 404. A profile awaiting an address keeps its source and state link without directions or location markup.
- A numbered GP duplicate must match every stored field except slug and ID. The original records remain available. Link to one listing and use its canonical and language targets for either URL. Differences in phone, address, source or evidence keep the records separate.

## Local production build checked on 16 December 2026

| Check | Result |
| --- | --- |
| Sitemap vs main | 3,812 URLs to 3,906, with 8 placeholder URLs removed and 102 GP profile URLs added |
| Bilingual coverage | 1,871 localities, 31 other routes and 51 profiles in each language |
| Public directory | 4,087 listings after setting aside 5 unlocated records and 9 exact duplicate GPs |
| Internal crawl | 16,866 unique HTML paths reachable from home after dropping query strings and fragments. All returned 200 with matching canonicals and language links. |
| Sitemap-only checks | No repeated titles or descriptions, no orphan pages, no redirects and no noindex directives |
| Edge cases | 54 route checks, 18 duplicate URLs and 14 GP routes with no matches |
| Remaining data review | Seven same-name GP pairs still share a title in each language. Source fields differ. None are promoted in the sitemap. |

Counts will change with the source data and the age of billing evidence. They measure the local build. Search Console reports actual indexing separately.

Run `npm test`, `npx tsc --noEmit --incremental false` and `npm run build` from `web/`. Start the production build locally and compare the XML to each page's canonical URL, language alternates and robots directives. Verify discovery from the home page independently of the sitemap.

## Lajamanu on a 390 px screen

The directory lists an urgent care clinic and returns no GP matches for this area. The clinic remains visible and the empty GP link is gone.

| Before | After |
| --- | --- |
| ![GP heading and a nearest GP link above the urgent care listing](lajamanu-before.png) | ![Urgent care heading with the same service and working actions](lajamanu-after.png) |
