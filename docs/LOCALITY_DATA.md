# Locality and postcode search

## Data source

Incorporates or developed using [G-NAF](https://data.gov.au/data/dataset/geocoded-national-address-file-g-naf) © Geoscape Australia licensed by the Commonwealth of Australia under the [Open Geo-coded National Address File (G-NAF) End User Licence Agreement](https://data.gov.au/data/dataset/geocoded-national-address-file-g-naf/resource/09f74802-08b1-4214-a6ea-3591b2753d30). Supplied without warranty. See the licence for conditions, attribution, disclaimers and restrictions on using the data for sending mail. Confirm deliverability independently before any mailing.

The [November 2026 GDA2020 release](https://data.gov.au/data/dataset/19432f89-dc3a-4ef3-b943-5326ef1dbecc/resource/f489b44e-2ed5-4937-81e2-7d6808f9ac80/download/g-naf_nov26_allstates_gda2020_psv_121.zip) supplies locality names, locality points and postcode evidence for all states and territories. This search index groups and rounds those data for finding nearby clinics. The website does not publish individual G-NAF address records.

## Rebuild

Use Python 3.10 or later. Download the all-state GDA2020 PSV ZIP from the release page. Run these commands from the repository root with a new database path.

    python3 -B scripts/build_locality_index.py --archive /path/to/GNAF.zip --database /path/to/new.sqlite --release "November 2026 GDA2020"
    cd web
    node --test tests/*.test.cjs
    npm run build

The builder takes current principal address rows with four-digit postcodes and excludes retired rows, aliases and confidence -1. It joins grouped counts to active locality points and names. The most common postcode for a locality is the default for name lookup. Explicit postcode searches include secondary codes. Web labels are deduplicated by name, state and postcode. The SQLite database preserves distinct locality identifiers.

The November snapshot has 15,338 distinct locality identifiers, 15,339 locality/postcode pairs and 2,640 postcodes. It represents address-backed localities. PO box labels and mailing-only codes can differ from postal directories. It does not establish that a clinic exists in every suburb.

Distances are approximate straight-line distances from the selected locality point. A multi-locality postcode starts at the mean of its locality points, with individual suburb choices shown. A postcode that crosses state boundaries prompts for the area first. The original clinic geocoding input remains separate. A routine clinic sync leaves the search index intact.
