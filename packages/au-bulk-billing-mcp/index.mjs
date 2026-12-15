#!/usr/bin/env node
/**
 * au-bulk-billing-mcp — Zero-dependency MCP Server & CLI
 *
 * Exposes 4,088 official Australian Dept of Health / Healthdirect clinics:
 *  - find_bulk_billing_clinics(query, state, category, bulkOnly, limit)
 *  - get_suburb_bulk_billing_summary(state, suburb)
 *  - estimate_medicare_gap_fee(mbsItem, clinicFeeAud)
 *
 * CLI usage:
 *   node index.mjs --query "box hill" --category gp
 *
 * MCP stdio usage:
 *   node index.mjs
 */

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "..", "..", "data");

const clinics = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "clinics.json"), "utf8"));
const suburbs = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "suburbs.json"), "utf8"));
const postcodes = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "postcodes_index.json"), "utf8"));

const MBS_TABLE = {
  "23": { name: "Standard GP Consultation (<20 min)", rebateAud: 43.9 },
  "36": { name: "Long GP Consultation (20-39 min)", rebateAud: 84.9 },
  "44": { name: "Extended GP Consultation (40+ min)", rebateAud: 125.1 },
  "2715": { name: "GP Mental Health Treatment Plan", rebateAud: 103.7 },
  "80110": { name: "Registered Psychologist Session", rebateAud: 96.65 },
};

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function findClinics({
  query = "",
  state = "",
  category = "all",
  bulkOnly = false,
  chineseOnly = false,
  weekendOnly = false,
  onlineBookingOnly = false,
  radiusKm = 15,
  limit = 15,
}) {
  const q = String(query || "").trim().toLowerCase();
  const st = String(state || "").trim().toUpperCase();
  const cat = String(category || "all").trim().toLowerCase();
  let targetLat = null;
  let targetLng = null;

  if (/^\d{4}$/.test(q) && postcodes[q]) {
    targetLat = postcodes[q].lat;
    targetLng = postcodes[q].lng;
  } else if (q) {
    const sub = suburbs.find(
      (s) =>
        s.suburb.toLowerCase() === q && (!st || s.state === st)
    );
    if (sub) {
      targetLat = sub.lat;
      targetLng = sub.lng;
    }
  }

  const out = [];
  for (const c of clinics) {
    if (st && c.state !== st) continue;
    if (cat && cat !== "all" && c.category !== cat && c.categorySlug !== cat) continue;
    if (bulkOnly && c.billingStatus !== "100_percent_bulk_billing") continue;
    if (chineseOnly && !c.speaksChinese) continue;
    if (weekendOnly && !c.openWeekends) continue;
    if (onlineBookingOnly && !c.bookingUrl) continue;

    if (targetLat !== null && targetLng !== null) {
      const dist = haversineKm(targetLat, targetLng, c.lat, c.lng);
      if (dist <= radiusKm) {
        out.push({ ...c, distanceKm: Math.round(dist * 10) / 10 });
      }
      continue;
    }

    if (q) {
      const hay = `${c.name} ${c.suburb} ${c.postcode} ${c.address}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    out.push(c);
  }

  if (targetLat !== null) {
    out.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
  }

  return {
    totalMatched: out.length,
    clinics: out.slice(0, Math.min(Number(limit) || 15, 50)).map((c) => ({
      name: c.name,
      billingBadge: c.billingBadge,
      category: c.categoryLabel,
      address: c.address,
      phone: c.phone,
      website: c.website,
      bookingProvider: c.bookingProvider ?? null,
      bookingUrl: c.bookingUrl ?? null,
      languages: c.languages ?? [],
      openWeekends: Boolean(c.openWeekends),
      distanceKm: c.distanceKm ?? null,
      sourceUrl: c.sourceUrl,
    })),
  };
}

function getSuburbSummary({ state = "VIC", suburb = "" }) {
  const st = String(state).trim().toUpperCase();
  const q = String(suburb).trim().toLowerCase();
  const match = suburbs.find(
    (s) => s.state === st && (s.suburb.toLowerCase() === q || s.suburbSlug === q)
  );
  if (!match) return { found: false, message: `No exact suburb match for ${suburb}, ${st}` };
  return { found: true, ...match };
}

function estimateGapFee({ mbsItem = "23", clinicFeeAud = 95 }) {
  const item = MBS_TABLE[String(mbsItem)] || MBS_TABLE["23"];
  const fee = Math.max(0, Number(clinicFeeAud) || 0);
  const gap = Math.max(0, Math.round((fee - item.rebateAud) * 100) / 100);
  return {
    mbsItem: String(mbsItem),
    serviceName: item.name,
    estimatedMedicareRebateAud: item.rebateAud,
    privateClinicFeeAud: fee,
    estimatedGapFeeAud: gap,
    note: "Verify exact current MBS schedule fees at mbsonline.gov.au.",
  };
}

// CLI mode if --query flag passed
const cliArgs = process.argv.slice(2);
if (cliArgs.includes("--query") || cliArgs.includes("--help")) {
  if (cliArgs.includes("--help")) {
    console.log("Usage: node index.mjs --query \"box hill\" [--state VIC] [--category gp] [--limit 10]");
    process.exit(0);
  }
  const getArg = (flag, def = "") => {
    const idx = cliArgs.indexOf(flag);
    return idx >= 0 && cliArgs[idx + 1] ? cliArgs[idx + 1] : def;
  };
  const result = findClinics({
    query: getArg("--query"),
    state: getArg("--state"),
    category: getArg("--category", "all"),
    bulkOnly: cliArgs.includes("--bulk-only"),
    limit: Number(getArg("--limit", "10")),
  });
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

// Standard MCP JSON-RPC 2.0 over stdio
const TOOLS = [
  {
    name: "find_bulk_billing_clinics",
    description:
      "Search 4,088 official Australian Bulk Billing GPs, Federal Medicare Urgent Care Clinics, and Medicare MRI/PET units by suburb, postcode, state, and category.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Australian suburb name, 4-digit postcode, or clinic name (e.g. 'Box Hill', '3128', 'Melbourne')." },
        state: { type: "string", description: "Optional state code: VIC, NSW, QLD, WA, SA, NT, TAS, ACT." },
        category: { type: "string", description: "all | gp | urgent-care | mri-imaging | pet-imaging | womens-health | mental-health" },
        bulkOnly: { type: "boolean", description: "Set true to return only 100% Bulk Billed ($0 gap) GPs, UCCs, and Mental Health Centres." },
        chineseOnly: { type: "boolean", description: "Set true to filter clinics whose official website advertises Mandarin / Cantonese / Chinese-speaking doctors." },
        weekendOnly: { type: "boolean", description: "Set true to filter clinics whose official website advertises Saturday, Sunday, or 7-day hours." },
        onlineBookingOnly: { type: "boolean", description: "Set true to filter clinics with a direct HotDoc / HealthEngine / AutoMed online booking link." },
        radiusKm: { type: "number", description: "Search radius in km around suburb/postcode (default 15)." },
        limit: { type: "number", description: "Max clinics to return (default 15, max 50)." },
      },
      required: ["query"],
    },
  },
  {
    name: "get_suburb_bulk_billing_summary",
    description: "Get verified bulk billing clinic counts (GP, Urgent Care, MRI, PET) for an Australian suburb.",
    inputSchema: {
      type: "object",
      properties: {
        state: { type: "string", description: "State code e.g. VIC, NSW, QLD" },
        suburb: { type: "string", description: "Suburb name e.g. Box Hill, Glen Waverley, Parramatta" },
      },
      required: ["state", "suburb"],
    },
  },
  {
    name: "estimate_medicare_gap_fee",
    description: "Estimate Australian Medicare rebate and out-of-pocket gap fee for common MBS items (23, 36, 44, 2715, 80110).",
    inputSchema: {
      type: "object",
      properties: {
        mbsItem: { type: "string", description: "MBS item number: 23, 36, 44, 2715, or 80110" },
        clinicFeeAud: { type: "number", description: "Private clinic fee in AUD (e.g. 95)" },
      },
      required: ["mbsItem", "clinicFeeAud"],
    },
  },
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }

  const { id, method, params } = req;
  if (method === "initialize") {
    send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "au-bulk-billing-mcp", version: "1.0.0" },
      },
    });
  } else if (method === "notifications/initialized") {
    // no-op
  } else if (method === "tools/list") {
    send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  } else if (method === "tools/call") {
    const name = params?.name;
    const args = params?.arguments || {};
    let payload;
    if (name === "find_bulk_billing_clinics") payload = findClinics(args);
    else if (name === "get_suburb_bulk_billing_summary") payload = getSuburbSummary(args);
    else if (name === "estimate_medicare_gap_fee") payload = estimateGapFee(args);
    else {
      send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } });
      return;
    }
    send({
      jsonrpc: "2.0",
      id,
      result: { content: [{ type: "text", text: JSON.stringify(payload, null, 2) }] },
    });
  } else if (id !== undefined) {
    send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
});
