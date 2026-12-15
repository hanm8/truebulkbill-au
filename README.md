# TrueBulkBill AU — Independent Australian Bulk Billing Directory

An independent, free, bilingual (English + Chinese) Australian directory with a national source directory and a Greater Melbourne GP fee cross-check (all 8 states & territories). Not affiliated with Medicare, Services Australia, or the Australian Government.

## Greater Melbourne GP policies

[Refresh the GP fee audit and review clinic submissions](docs/MELBOURNE_FEES.md). Clinic websites and public data are the default. Only approved practice submissions receive a dated official clinic update badge. The GP policy file adds locations to the base directory.

## Upstream Public Data Sources
- **3,337** Bulk Billing GPs (`healthgovau.github.io/public-data/healthdirect/gp-bb-finder.json`)
- **137** Federal Medicare Urgent Care Clinics (Dept of Health ArcGIS FeatureServer)
- **421** Medicare-Eligible MRI Units (Dept of Health ArcGIS FeatureServer)
- **139** Medicare-Eligible PET Units (Dept of Health ArcGIS FeatureServer)
- **33** Endometriosis & Pelvic Pain Clinics
- **21** Perinatal / Medicare Mental Health Centres

## Quick Start

### 1. Refresh Upstream Public Data & Run Polite Clinic Website Checks
```bash
python3 scripts/sync_and_build.py --refresh
python3 scripts/enrich_clinics.py --workers 60
python3 scripts/enrich_doctors_subpages.py
# Run the independent Melbourne fee audit against the updated web data
python3 scripts/audit_gp_fees.py
```

### 2. Run the Next.js Web App Locally
```bash
cd web
npm run dev
# Opens http://localhost:3000
```
