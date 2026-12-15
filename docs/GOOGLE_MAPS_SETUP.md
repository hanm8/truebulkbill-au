# Google Maps JS API Setup ($0/Month Cost-Guard Playbook)

TrueBulkBill AU supports **real Google Maps JS API** with two built-in billing safeguards:
1. **Click-to-Load on SEO Pages:** On all 1,892 suburb pages & 4,088 clinic detail pages, Google Maps only loads when a real visitor clicks **"Open Interactive Google Map / 展开 Google 交互地图"** (zero billable map loads burned by Googlebot or list-only readers). On the homepage finder, clicking the **"Map / 地图"** toggle opens Google Maps immediately.
2. **Automatic $0 Fallback:** If no API key is configured OR if your daily quota cap is reached, `ClinicMap.tsx` seamlessly falls back to Leaflet + OpenStreetMap so the map never breaks.

## 5-Minute Google Cloud Setup (Mathematically Locked at $0/mo)
1. Open Google Cloud Console → **APIs & Services → Library** → enable **Maps JavaScript API**.
2. Go to **APIs & Services → Credentials → Create Credentials → API Key**.
3. **Restrict the key (MANDATORY):**
   - **Application restrictions → Websites (HTTP referrers):**
     - `https://truebulkbill.com.au/*` (replace with your domain)
     - `https://*.vercel.app/*`
     - `http://localhost:3128/*`
   - **API restrictions → Restrict key → select ONLY `Maps JavaScript API`.**
4. **Lock Hard Daily Quota Cap to Stay 100% Free:**
   - Go to **APIs & Services → Maps JavaScript API → Quotas & System Limits**.
   - Edit **"Map loads per day"** → set to **`300`** (`300 × 30 = 9,000/mo`, safely under Google's `10,000/mo` free Dynamic Maps tier!).
   - If a viral post ever exceeds 300 map clicks in a single day, Google pauses billable loads and TrueBulkBill automatically falls back to Leaflet/OSM until midnight — **$0 surprise bill guaranteed!**
5. Add the key to `/Users/hanma/Developer/truebulkbill/web/.env.local` (for local) and **Vercel Project Environment Variables** (for production):
   ```bash
   NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=AIzaSy...
   ```
   Then rebuild & restart (`npm run build`).
