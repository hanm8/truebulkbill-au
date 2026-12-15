# TrueBulkBill AU — Independent Australian Bulk Billing Open Data Directory & MCP

An independent, free, bilingual (English + Chinese) programmatic SEO directory, REST API, and MCP server covering **4,088 Australian clinics** across **1,892 suburbs** (all 8 states & territories). Not affiliated with Medicare, Services Australia, or the Australian Government.

## Upstream Public Data Sources (Zero Third-Party Directory Scraping)
- **3,337** Official 100% Bulk Billing GPs (`healthgovau.github.io/public-data/healthdirect/gp-bb-finder.json`)
- **137** Federal Medicare Urgent Care Clinics (Dept of Health ArcGIS FeatureServer)
- **421** Licensed Medicare-Eligible MRI Units (Dept of Health ArcGIS FeatureServer)
- **139** Accredited Medicare-Eligible PET Units (Dept of Health ArcGIS FeatureServer)
- **33** Federal Endometriosis & Pelvic Pain Clinics
- **21** Federal Perinatal / Medicare Mental Health Centres

## Quick Start

### 1. Refresh Official Federal Data & Run Polite Clinic Website Enrichment
```bash
# Pull latest official federal datasets (health.gov.au / Healthdirect)
python3 scripts/sync_and_build.py --refresh

# Enrich clinics directly from their own official websites (HotDoc/HealthEngine booking links, weekend hours, languages)
python3 scripts/enrich_clinics.py --workers 60
python3 scripts/enrich_doctors_subpages.py
```

### 2. Run the Next.js Web App Locally
```bash
cd web
npm run dev
# Opens http://localhost:3000
```

### 3. Use the Zero-Dependency CLI / MCP Server
```bash
node packages/au-bulk-billing-mcp/index.mjs --query "box hill" --category gp
```
