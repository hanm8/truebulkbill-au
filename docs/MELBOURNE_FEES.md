# Greater Melbourne GP fees

TrueBulkBill independently maintains a directory. Clinic participation is optional. A public listing, an automated match, a manual source review and a clinic submission have different meanings.

## Refresh and review

Run from the repository root using Python 3.10 or later, curl and a working Australia/Melbourne time zone database.

```sh
python3 scripts/audit_gp_fees.py --workers 10
# Review .fee-audit/melbourne-gp-review.html, summary.json and review.csv
python3 scripts/audit_gp_fees.py --offline --publish
git diff -- web/src/data/gp-fees.json
```

The first command refreshes the government finder, reads public clinic pages and writes an ignored local audit directory. The second replays complete observations on the same Melbourne calendar day. The publish flag only writes the release file in this checkout. It does not deploy or change a confirmed policy. Use the same `--cache /absolute/directory` on both commands to keep the working data elsewhere. The web server never crawls at request time.

Open the local HTML file directly. The search, directory scope, billing type, source and collection status combine. Counts apply before pagination. CSV export includes the entire filtered selection. Candidate and duplicate rows are leads for verification. Only the reviewed release snapshot belongs in the web data directory.

To rebuild the HTML from a saved audit and the current public practice confirmations without network requests, run this from the repository root.

~~~sh
python3 -B scripts/gp_fees/review.py --cache .fee-audit
~~~

## Finding and comparing a GP

The finder starts with a location choice. Device location is requested only on a click. Suburb, postcode and device searches use a 25 km radius by default. Postcode 3163 offers three distinct suburb centres. A postcode with multiple localities in one state uses their mean point unless the visitor selects a suburb. Locations across different states require disambiguation. Distances are straight-line estimates. Rank on unrounded distances, then round for display. Show the nearest five first. The map opens around those five and retains every matching pin. Only the explicit local-only filter restricts addresses to the suburb or postcode.

Age, concession card and day are optional. Opening on Saturday or Sunday is a separate claim from bulk billing on that day. An explicit weekend fee overrides general concessions. Where day-specific eligibility is unclear, show a call-first action and keep booking available. Billing counts cover all matches before the billing tab and pagination. Public rules use bilingual icon-and-text rows. Publish the condition, exception and source without a dollar figure. The standalone calculator accepts a visitor’s own quote and does not supply clinic or Medicare prices.

An official update indicates the practice supplied a reviewed, current policy. It can describe private or conditional billing. Group filters combine general Medicare listings with explicit conditions from reviewed pages or active confirmations. DVA requires an explicit policy. The child filter requires coverage through age 15. A separate choice covers age 16. Restrictive rules that lack structured evidence are still visible in unfiltered results. Recheck website evidence at 45 days and practice updates at 90 days or their earlier expiry.

The English and Chinese eligibility and comparison guides share the finder. The four pilot GP area pages also render nearby records in the initial HTML. Keep their paths in both route parameter lists and in the sitemap. Smoke-test the built server, including paths outside the most common suburbs. The analytics categories are `eligibility_guide`, `billing_comparison` and `gp_area`. Compare distinct sessions with visible cards and booking or telephone clicks. The site does not receive appointment outcomes. Do not send the suburb, clinic, card, age or quote values to analytics.

## Sources

- The [GP finder](https://www.health.gov.au/bulk-billing) is the current government comparison. The [additional NHSD extract and ABS 2GMEL boundary](../scripts/gp_fees/REGION.md) establish possible locations. The 2025 extract can include stale or duplicate entries. If that retired dataset becomes unavailable, reuse an already verified copy in the cache or review a replacement before refreshing. Do not interpret missing records as private billing.
- Match a named clinic, address and postcode before adding a website to `scripts/gp_fees/sites.json`. Use `local.json` for a checked location missing from both directories. Look for nearby duplicates and different branches. Preserve the clinic key and government evidence. A candidate without sufficient evidence stays in the review queue.
- The reader requests a homepage and at most two relevant pages using a per-domain delay, public-address checks and robots rules. Rate limits, failed reads, blocked pages, uncertain branch matches and missing websites remain separate outcomes. The collector avoids practitioner profiles. A machine classification indicates a signal suitable for comparison, never patient-specific eligibility.
- Inspect contradictions and eligibility rules. Fresh human source readings belong in `reviewed.json` with date, fee URL and a short English and Chinese summary. Date-specific observations expire after 45 days. Check the age boundary carefully. For age 16 or younger, the exclusive upper bound is 17. `standardFeeCandidate` is a possible gross consultation price for manual review. Do not present it as a gap or patient quote.
- Only the reduced snapshot goes into the website. Do not commit raw HTML, audit exports, browser data, credentials, invitation files or private notes. Review changes to existing listings as well as additions. A sudden drop in coverage blocks publication.
- The default GP search includes practices with conditions. The narrower filter includes government listings without known conflicts and current all-eligible clinic confirmations. A confirmed private policy remains private. A confirmed conditional policy remains conditional. Patients should check their own visit directly.

### HotDoc

The default run collects booking links from the directory and clinic websites, then discards ambiguous or cross-postcode links. No HotDoc content is ingested by default. See the [patient terms](https://practices.hotdoc.com.au/terms-of-services-patients/). Check reuse permission separately from robots rules.

```sh
node scripts/gp_fees/hotdoc.mjs --input .fee-audit/hotdoc-input.json --out .fee-audit/booking.json
```

This is a dry run. Only with applicable permission, use the same command with `--authorized` and an installed Playwright Chromium environment. Set `PLAYWRIGHT_MODULE` and `PLAYWRIGHT_EXECUTABLE_PATH` for a separate installation. The adapter reads rendered public policies, checks practice identity and stops at access barriers. Supply the result to the audit with `--hotdoc-results .fee-audit/booking.json`. Results must match the current key and booking URL and be less than 14 days old. Conflicts require review. A booking link alone cannot create a listing, a fee or an official update.

## Optional practice confirmation

Use the project’s private Vercel Blob store. Only the server and authorised operator environment should have the Blob credential. The CLI defaults to development and stores records under distinct development, preview and production prefixes. Treat any environment with a store credential as trusted. The prefixes prevent accidental cross-use of public links, not access by a store administrator.

1. Check the practice identity and authorised contact through a known clinic channel. Confirm the listing name and location. Never use patient contacts.
2. From `web/`, with the relevant private Blob environment loaded, create a single-use link in a new private file outside the repository. No command sends mail. Share the link directly only with the authorised practice representative.
3. The private form loads the clinic details and available evidence. The bearer secret is in the URL fragment. The page removes it from browser history, omits analytics and sends it to the API only as an authorization header. The link expires after seven days. Each successful submission creates one pending update and consumes the link.
4. Review the pending policy, identity and authority against an independent practice channel. Never copy a private note, patient detail or personal contact into a public summary. Check whether different doctors, services or times have different rules. Omit prices from public summaries. A conditional policy needs a plain-language summary.
5. Export approved records, review the diff and release through the usual pull request. The public badge identifies the clinic as the source, with its confirmation date in Melbourne time. It expires 90 days after submission. The original evidence remains available. New submissions stay pending until approved. To remove a published update, withdraw the approved record, re-export and release. Older approvals do not return after withdrawal.

```sh
cd web
npm run practice -- invite CLINIC_KEY --stage production --verified-contact --output /absolute/private/unused-file.txt
npm run practice -- pending --stage production
npm run practice -- show REVIEW_ID --stage production
npm run practice -- approve REVIEW_ID --stage production --identity-checked --summary "Reviewed public wording" --summary-zh "已核对的中文说明"
npm run practice -- export --stage production
# Other operations for the applicable lifecycle state
npm run practice -- revoke INVITE_ID --stage production
npm run practice -- reject PENDING_ID --stage production
npm run practice -- withdraw APPROVED_ID --stage production
```

For development use a separate test record with `--stage development --origin http://localhost:3000`. For previews use the exact approved project deployment hostname with `--stage preview --origin https://…`. Never reuse a real invitation for testing. The optional manual note is private. The exported public data has no invitation token, operator review ID, contact address or private note.

## Checks

```sh
python3 -B -m unittest discover -s scripts/gp_fees
node --test scripts/gp_fees/hotdoc.test.mjs scripts/gp_fees/review.test.cjs
cd web
npm test
npx tsc --noEmit --incremental false
npm run build
```

The rendered-policy fixture runs when `PLAYWRIGHT_MODULE` is provided. All automated tests use synthetic practice submissions. The phone-sized clinic example below is fictional.

| Independent collection | Approved practice example |
| --- | --- |
| ![Search near Glen Huntly](qa/gp-fees-after.png) | ![Fictional practice with dated update](qa/gp-fees-confirmed.png) |
