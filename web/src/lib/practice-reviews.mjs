// Server and operator CLI only. Never store a bearer token or place it in a query string.
import { createHash, randomBytes } from "node:crypto";
import { BlobPreconditionFailedError, get, list, put } from "@vercel/blob";

const week = 7 * 86400000;
const flags = ["pension", "healthCare", "dva", "weekdaysOnly", "selectedDoctors"];
const fields = [...flags, "billing", "newPatients", "childUnder", "standardFee", "note"];
export const blankPolicy = {
  billing: "unknown",
  childUnder: null,
  pension: false,
  healthCare: false,
  dva: false,
  weekdaysOnly: false,
  selectedDoctors: false,
  newPatients: "unknown",
  standardFee: null,
  note: "",
};

export function validPolicy(p) {
  if (
    !p ||
    Array.isArray(p) ||
    typeof p !== "object" ||
    Object.keys(p).length !== fields.length ||
    !fields.every((k) => Object.hasOwn(p, k)) ||
    !flags.every((k) => typeof p[k] === "boolean")
  )
    return false;
  if (
    !["all", "conditional", "private", "unknown"].includes(p.billing) ||
    !["yes", "no", "unknown"].includes(p.newPatients)
  )
    return false;
  if (p.childUnder !== null && (!Number.isInteger(p.childUnder) || p.childUnder < 1 || p.childUnder > 19)) return false;
  const fee = p.standardFee;
  if (fee !== null && (!Number.isFinite(fee) || fee < 0 || fee > 5000 || Number(fee.toFixed(2)) !== fee)) return false;
  if (typeof p.note !== "string" || p.note.length > 450 || /[<>\u0000-\u0008\u000b-\u001f]/.test(p.note)) return false;
  const restricted = flags.some((k) => p[k]) || p.childUnder !== null;
  if (p.billing !== "conditional" && restricted) return false;
  if (p.billing === "conditional" && !restricted && !p.note.trim()) return false;
  return true;
}

export function digest(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function invitationOrigin(stage, value) {
  const url = new URL(value || (stage === "production" ? "https://truebulkbill.com.au" : "http://localhost:3000"));
  const clean = !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash;
  const matches =
    (stage === "production" && url.origin === "https://truebulkbill.com.au") ||
    (stage === "development" && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)) ||
    (stage === "preview" &&
      url.protocol === "https:" &&
      !url.port &&
      /^truebulkbill-(?:au-)?[a-z0-9]{9}-hanm8s-projects\.vercel\.app$/.test(url.hostname));
  if (!clean || !matches) throw new Error("Origin must match the project and target environment");
  return url.origin;
}

export function makeInvite(row, policy = blankPolicy, confirmedAt = null, now = Date.now()) {
  if (!/^[0-9a-f]{20}$/.test(row.key) || !row.name || !row.address || !validPolicy(policy))
    throw new Error("Clinic identity or prefill is incomplete");
  const token = randomBytes(32).toString("base64url");
  const { name, address, website, phone } = row;
  return {
    token,
    id: digest(token),
    record: {
      key: row.key,
      clinic: { name, address, website: website ?? null, phone: phone ?? null },
      policy,
      confirmedAt,
      state: "invited",
      issuedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + week).toISOString(),
    },
  };
}

// No writable local production fallback. Preview and development never accept production links.
export function privateStore(scope = process.env.VERCEL_ENV || "development") {
  if (!["production", "preview", "development"].includes(scope)) throw new Error("Invalid environment");
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) throw new Error("Private storage unavailable");
  const prefix = "clinic-policies/v1/" + scope + "/";
  function path(id) {
    if (!/^[a-f0-9]{64}$/.test(id)) throw new Error("Invalid review id");
    return prefix + id + ".json";
  }
  return {
    async read(id) {
      const value = await get(path(id), { access: "private", useCache: false });
      if (!value || value.statusCode !== 200) return null;
      if (!value.blob.etag) throw new Error("Missing storage version");
      return { record: await new Response(value.stream).json(), version: value.blob.etag };
    },
    async ids() {
      const ids = [];
      let cursor;
      do {
        const page = await list({ prefix, cursor });
        for (const entry of page.blobs) ids.push(entry.pathname.slice(prefix.length, -5));
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      return ids;
    },
    async save(id, record, version = undefined) {
      try {
        await put(path(id), JSON.stringify(record), {
          access: "private",
          contentType: "application/json",
          addRandomSuffix: false,
          ...(version ? { ifMatch: version } : { allowOverwrite: false }),
        });
        return true;
      } catch (error) {
        if (error instanceof BlobPreconditionFailedError) return false;
        throw error;
      }
    },
  };
}

const reply = (status, body = {}) =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
      Vary: "Authorization",
    },
  });

async function parseBody(req) {
  if (
    !/^application\/json(?:\s*;|$)/i.test(req.headers.get("content-type") || "") ||
    Number(req.headers.get("content-length")) > 4096 ||
    !req.body
  )
    return null;
  const reader = req.body.getReader(),
    chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > 4096) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return null;
  }
}

export async function handlePractice(req, storeFactory = privateStore) {
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.get("authorization") || "");
  if (!match) return reply(401);
  const id = digest(match[1]);
  try {
    const store = storeFactory();
    const current = await store.read(id);
    if (!current || !(Date.parse(current.record.expiresAt) > Date.now()) || current.record.state === "revoked")
      return reply(401);
    const { record, version } = current;
    if (record.state !== "invited") return reply(409);
    if (req.method === "GET") {
      const { clinic, policy, confirmedAt } = record;
      // Never return a legacy dollar amount from an already-issued invitation.
      return reply(200, { clinic, policy: { ...policy, standardFee: null }, confirmedAt });
    }
    if (req.method !== "POST") return reply(405);
    const body = await parseBody(req);
    if (body?.attested !== true || Object.keys(body).length !== 2 || !validPolicy(body.policy)) return reply(400);
    if (!version) throw new Error("No storage version");
    const updated = {
      ...record,
      state: "pending",
      policy: body.policy,
      submittedAt: new Date().toISOString(),
      attested: true,
    };
    return (await store.save(id, updated, version)) ? reply(202, { state: "pending" }) : reply(409);
  } catch {
    return reply(503);
  }
}

export function containsPrice(value) {
  return /[$＄]|\bAUD\b|\d\s*(?:元|澳元|澳币|dollars?|cents?)/iu.test(value ?? "");
}

export function approvedSnapshot(records, now = Date.now()) {
  const latest = {};
  for (const r of records) {
    if (
      !["approved", "withdrawn"].includes(r.state) ||
      !/^[0-9a-f]{20}$/.test(r.key) ||
      !(Date.parse(r.reviewedAt) <= now && Date.parse(r.reviewedAt) >= Date.parse(r.submittedAt)) ||
      r.attested !== true ||
      r.identityChecked !== true
    )
      continue;
    if (!latest[r.key] || latest[r.key].reviewedAt < r.reviewedAt) latest[r.key] = r;
  }
  const verified = {};
  for (const [key, r] of Object.entries(latest)) {
    const age = now - Date.parse(r.submittedAt);
    if (
      r.state !== "approved" ||
      !(age >= 0 && age < 90 * 86400000) ||
      !validPolicy(r.policy) ||
      r.policy.billing === "unknown" ||
      typeof r.summary !== "string" ||
      (r.policy.billing === "conditional" && !r.summary.trim()) ||
      containsPrice(r.summary) || containsPrice(r.summaryZh) ||
      r.summary.length > 240 ||
      /[<>\r\n]/.test(r.summary)
    )
      continue;
    // The note is private. Publish only the summary explicitly checked by the operator.
    const { note, standardFee, ...policy } = r.policy;
    verified[key] = {
      ...policy,
      summary: r.summary,
      confirmedAt: r.submittedAt,
      ...(typeof r.summaryZh === "string" && r.summaryZh.length <= 240 && !/[<>\r\n]/.test(r.summaryZh) && r.summaryZh
        ? { summaryZh: r.summaryZh }
        : {}),
      reviewedAt: r.reviewedAt,
      expiresAt: new Date(Date.parse(r.submittedAt) + 90 * 86400000).toISOString(),
    };
  }
  return verified;
}
