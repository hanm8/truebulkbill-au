# Greater Melbourne GP candidates

Run from this directory with Python 3 and curl.

```sh
python3 region.py --cache-dir ../../.fee-audit
```

This downloads the ABS 2021 GCCSA full polygon for 2GMEL in EPSG:4326 and the Geoscience Australia CSV. The boundary uses longitude, latitude. The geographic test includes points on polygon edges. VIC and the polygon must both match.

## Sources and attribution

Based on Australian Bureau of Statistics data, ASGS Edition 3 (2021), GCCSA 2GMEL, CC BY 4.0. The service transforms the full geometry to geographic coordinates. No simplification is requested.

- ABS service https://geo.abs.gov.au/arcgis/rest/services/ASGS2021/GCCSA/MapServer
- ABS definition https://www.abs.gov.au/statistics/standards/australian-statistical-geography-standard-asgs/edition-3-july-2021-june-2026/main-structure-and-greater-capital-city-statistical-areas/greater-capital-city-statistical-areas
- Licence https://creativecommons.org/licenses/by/4.0/

National HealthDirect Health Facilities, Butcher, G. and Mciver, N., © Commonwealth of Australia (Geoscience Australia) 2025, CC BY 4.0. Incorporates G-NAF © Geoscape Australia licensed by the Commonwealth of Australia under the Open G-NAF EULA.

- Metadata https://researchdata.edu.au/national-healthdirect-health-facilities/3425583
- CSV https://d28rz98at9flks.cloudfront.net/149331/149331_01_1.csv
- March 2025 NHSD extract, released November 2025. GA announces decommissioning on 30 November 2026. Treat the downloaded records as candidates requiring current verification.

## Reconciliation

Only active GA rows with class GP and service type General practice service are included. Federal finder and existing site GP records are filtered by VIC and the same boundary. Exact normalized name, address and postcode plus compatible coordinates permit merging. Address normalization expands common street abbreviations to a common form. Similar nearby names and shared addresses are flagged for review and retained separately. Missing names are retained with coordinate-based keys.

Keys derive from normalized identity and use coordinates when identity is incomplete. Existing site slugs are copied only from matched site records. Additional matched slugs appear in aliasSlugs. government indicates federal finder inclusion. gaId identifies the GA source record where available. No fee or current billing status is inferred from GA.

Run unit tests with `python3 -B -m unittest test_source`.
