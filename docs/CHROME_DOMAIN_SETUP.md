# truebulkbill.com.au: DNS setup (Claude in Chrome, 15 Dec 2026, ~20:30 AEDT)

## What I saw in Chrome (VIPControl)
- Already logged in. There was no login, 2FA, CAPTCHA, or checkout/eligibility screen.
- Domains list: `truebulkbill.com.au` was **ACTIVE**, expiring in 365 days. Invoice 22965359 ($10.95 AUD, paid 15 Dec 2026) is in Billing.
- Domain DNS page (`/my-services/domains/871933582/manage#dns`): **DNS Hosting** was already the current configuration. Nameservers were `ns1`, `ns2` and `ns3.nameserver.net.au`.
- Records before the change:

  | Type | Host | Value | TTL |
  |---|---|---|---|
  | A | www.truebulkbill.com.au | 103.42.108.46 (VentraIP parking) | 14400 |
  | A | truebulkbill.com.au | 103.42.108.46 (VentraIP parking) | 14400 |
  | NS ×3 | truebulkbill.com.au | ns1/ns2/ns3.nameserver.net.au | 3600 |
  | TXT | _dmarc.truebulkbill.com.au | `v=DMARC1; p=none;` | 14400 |

  There were no MX records.

## What I changed (Option A, in VentraIP's free DNS Hosting)
- Deleted both parking A records (103.42.108.46), one for `www` and one for the apex.
- Added `A @ → 216.198.79.1` (TTL 3600).
- Added `A @ → 64.29.17.1` (TTL 3600).
- Added `CNAME www → 012e8d8fafc40a03.vercel-dns-017.com` (TTL 3600).
- Left the NS records and the `_dmarc` TXT record unchanged.
- Did not buy any paid add-ons and did not change any nameservers.

## Verification (right after saving)
- `dig +short NS truebulkbill.com.au` returns `ns1`, `ns2` and `ns3.nameserver.net.au`.
- `dig +short truebulkbill.com.au` returns `216.198.79.1` and `64.29.17.1`. Both the authoritative server and the recursive resolver give this.
- `dig +short www.truebulkbill.com.au` returns `012e8d8fafc40a03.vercel-dns-017.com.`, which resolves to the same two IPs.
- `vercel domains verify truebulkbill.com.au --project truebulkbill-au --json --scope hanm8s-projects` returns:
  - `status: ok`
  - `configured_correctly`
  - `misconfigured: false`
  - `conflicts: []`
  - `verified: true`
- `http://truebulkbill.com.au` returns **200**, served by Vercel.
- `http://www.truebulkbill.com.au` returns **308** to `https://truebulkbill.com.au/`.
- HTTPS: Vercel issued Let's Encrypt certificates (issuer `YE1`) for both names within about 5 minutes. The apex certificate's SAN is `truebulkbill.com.au` and the www certificate's SAN is `www.truebulkbill.com.au`. Both expire 15 Mar 2027 and Vercel renews them automatically.
  - `https://truebulkbill.com.au` returns **200**.
  - `https://www.truebulkbill.com.au` returns **308** to `https://truebulkbill.com.au/`.

**Status: live. Nothing left to do.**
