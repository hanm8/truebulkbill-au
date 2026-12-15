// Run from web with node --test tests/*.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
function compileModule(file, load) {
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const lib = {};
  new Function("exports", "require", code)(lib, load);
  return lib;
}
const gp = compileModule("src/lib/gp-fees.ts");
const lib = compileModule("src/lib/clinics.ts", (path) =>
  path === "./states" ? {} : path === "./gp-fees" ? gp : require("../src/" + path.slice(2)),
);
const { searchClinics, getClinicsForSuburb } = lib;

test("a shared name prompts for a place and never chooses the first state silently", () => {
  const result = searchClinics({ q: "Box Hill" });
  assert.equal(result.results.length, 0);
  for (const [state, postcode] of [
    ["NSW", "2765"],
    ["VIC", "3128"],
  ]) {
    assert(result.alternatives.some(([_, s, p]) => s === state && p === postcode));
    for (const query of [
      { q: "Box Hill", state },
      { q: "Box Hill, " + state + " " + postcode },
      { q: "box hill " + postcode },
    ]) {
      const place = searchClinics(query);
      assert.equal(place.resolvedLocation, "Box Hill " + state + " " + postcode);
      assert(place.total > 0);
      assert.equal(place.results[0].state, state);
    }
  }
});
test("postcodes retain leading zeros and places lacking a listing use their own locality point", () => {
  const darwin = searchClinics({ q: "0800" });
  assert.match(darwin.resolvedLocation, /NT 0800/);
  assert(darwin.total > 0);
  const nearby = searchClinics({ q: "Box Hill South VIC 3128" });
  assert(nearby.total > 0);
  assert.equal(nearby.approximate, false);
  assert.equal(nearby.resolvedLocation, "Box Hill South VIC 3128");
  assert.equal(searchClinics({ q: "ThisPlaceDoesNotExistXYZ" }).total, 0);
});
test("an exact suburb list never invents a zero distance for a whole suburb", () => {
  const { exact, nearby } = getClinicsForSuburb("vic", "box-hill");
  assert(exact.length > 1);
  assert(exact.every((c) => c.distanceKm === undefined));
  assert(nearby.every((c) => c.distanceKm >= 0 && c.distanceKm <= 10));
  assert(nearby.every((c, i) => i === 0 || c.distanceKm >= nearby[i - 1].distanceKm));
});
test("booking and weekend filters remain scoped to the search radius", () => {
  const { results } = searchClinics({
    q: "3128",
    category: "gp",
    onlineBookingOnly: true,
    weekendOnly: true,
  });
  assert(results.length);
  assert(results.every((c) => c.bookingUrl && c.openWeekends && c.category === "gp" && c.distanceKm <= 25));
});

test("mail-only postcodes do not create hundreds of suggestions for capital cities", () => {
  for (const [q, pc] of [
    ["Sydney NSW", "2000"],
    ["Melbourne VIC", "3000"],
    ["Perth WA", "6000"],
    ["Brisbane QLD", "4000"],
    ["Adelaide SA", "5000"],
    ["Hobart TAS", "7000"],
    ["Canberra ACT", "2601"],
    ["Darwin NT 0800", "0800"],
  ]) {
    const area = searchClinics({ q, category: "gp" });
    assert(area.resolvedLocation?.endsWith(pc), q);
    assert(area.total > 0, q);
  }
  const perth = searchClinics({ q: "Perth" }).alternatives;
  assert(perth.some(([_, state]) => state === "WA"));
  assert(perth.some(([_, state]) => state === "TAS"));
});

test("3163 keeps three independent location choices including Murrumbeena without a clinic", () => {
  const expected = ["Carnegie", "Glen Huntly", "Murrumbeena"].map((name) => [name, "VIC", "3163"]);
  const whole = searchClinics({ q: "3163", category: "gp" });
  assert.deepEqual(whole.postcodeAreas, expected);
  assert.deepEqual(
    lib.LOCALITY_LABELS.filter(([, , pc]) => pc === "3163"),
    expected,
  );
  assert.equal(whole.approximate, true);
  const index = require("../src/data/postcodes_index.json");
  const first = expected.map(([name, state, postcode]) => {
    const area = searchClinics({ q: [name, state, postcode].join(" "), category: "gp" });
    assert.equal(area.resolvedLocation, name + " VIC 3163");
    assert.equal(area.approximate, false);
    assert(area.total > 0);
    const [, , lat, lng] = index[postcode].find(([n]) => n === name);
    const c = area.results[0];
    assert.equal(c.distanceKm, Math.round(lib.haversineKm(lat, lng, c.lat, c.lng) * 10) / 10);
    return c.id;
  });
  assert(new Set(first).size > 1);
});

test("shared postcodes, duplicate display labels, state boundaries and multiple postcodes", () => {
  const area = searchClinics({ q: "2765" });
  assert(area.postcodeAreas.length > 8);
  assert(area.postcodeAreas.some((a) => a[0] === "Vineyard"));
  const choices = lib.LOCALITY_LABELS;
  assert.equal(choices.length, new Set(choices.map((a) => a.join("|"))).size);
  assert.equal(choices.filter(([s, , p]) => s === "Gungahlin" && p === "2912").length, 1);
  const byPc = new Map();
  for (const [, st, pc] of choices) {
    if (!byPc.has(pc)) byPc.set(pc, new Set());
    byPc.get(pc).add(st);
  }
  for (const [pc, states] of byPc)
    if (states.size > 1) {
      const result = searchClinics({ q: pc });
      assert(result.alternatives?.length > 1);
      assert(!result.results.length);
      for (const st of states) assert(searchClinics({ q: pc, state: st }).resolvedLocation?.includes(st));
    }
  assert.equal(searchClinics({ q: "Melbourne VIC 3004" }).resolvedLocation, "Melbourne VIC 3004");
});

test("Glen Huntly has local GP results, nearby clinics remain in their own suburbs", () => {
  const q = "Glen Huntly VIC 3163";
  const results = searchClinics({ q, category: "gp" }).results;
  const disputed = results.find((c) => c.name === "Glen Huntly Medical");
  const limited = results.find((c) => c.name === "Your Health Place Medical Centre");
  assert(disputed && limited);
  assert.equal(disputed.gpEvidence.feeUrl, "https://glenhuntlymedical.com.au/fees/");
  assert.equal(disputed.suburb.toLowerCase(), "glen huntly");
  assert(limited.bookingUrl.includes("hotdoc.com.au"));
  const restricted = searchClinics({ q, category: "gp", bulkOnly: true }).results;
  for (const item of [limited, disputed]) {
    if (!item.gpEvidence.confirmation) {
      assert(!restricted.some((r) => r.slug === item.slug));
      assert.notEqual(item.billingStatus, "100_percent_bulk_billing");
    }
  }
  const nearby = searchClinics({ q: "Murrumbeena VIC 3163", category: "gp" }).results;
  const hughesdale = nearby.find((c) => c.name === "Hughesdale Family Medical Centre");
  assert.equal(hughesdale.suburb.toLowerCase(), "hughesdale");
  assert(hughesdale.distanceKm > 0);
  assert.equal(lib.DATASET_STATS.totalClinics, lib.ALL_CLINICS.length);
  assert.equal(lib.DATASET_STATS.byState.VIC, lib.ALL_CLINICS.filter((c) => c.state === "VIC").length);
});

test("only an approved and current clinic policy takes priority over independent evidence", () => {
  const now = Date.parse("2026-12-15T03:00:00Z");
  const key = "00000000000000000001";
  const row = {
    slug: "example",
    name: "Example GP",
    key,
    state: "review",
    government: false,
    postcode: "3000",
    checkedAt: "2026-12-13",
    policy: { en: "Unclear", zh: "待确认" },
  };
  const snapshot = { practices: [row], governmentAsOf: "2026-12-13" };
  const base = [{ name: row.name, slug: row.slug, postcode: row.postcode, state: "VIC", category: "gp" }];
  const render = (approvals, at = now) =>
    gp.applyGPFees(base, [], lib.DATASET_STATS, snapshot, approvals, at).clinics[0];
  const confirmed = {
    billing: "all",
    newPatients: "yes",
    standardFee: null,
    summary: "",
    confirmedAt: "2026-12-14T01:00:00Z",
    reviewedAt: "2026-12-14T05:00:00Z",
    expiresAt: "2027-02-01T00:00:00Z",
  };
  assert.equal(render({}).gpEvidence.confirmation, undefined);
  assert.equal(render({ other: confirmed }).gpEvidence.confirmation, undefined);
  assert.equal(render({ [key]: { ...confirmed, reviewedAt: "" } }).gpEvidence.confirmation, undefined);
  assert.equal(render({ [key]: { ...confirmed, expiresAt: "2028-12-10" } }).gpEvidence.confirmation, undefined);
  const result = render({ [key]: confirmed });
  assert.equal(result.billingStatus, "100_percent_bulk_billing");
  assert.equal(result.gpEvidence.state, "review");
  assert.equal(result.acceptingNewPatients, true);
  assert.equal(gp.gpLabel(result.gpEvidence, "zh"), "全额结算");
  const privateClinic = render({ [key]: { ...confirmed, billing: "private", standardFee: 90 } });
  assert.match(privateClinic.billingNote, /A\$90.00/);
  assert.equal(privateClinic.billingBadge, "Private billing");
  const warmExpired = gp.currentGP(result, Date.parse(confirmed.expiresAt));
  assert.equal(warmExpired.gpEvidence.confirmation, undefined);
  assert.equal(warmExpired.billingStatus, "medicare_eligible_confirm_bulk_bill");
  const expired = render({ [key]: confirmed }, Date.parse(confirmed.expiresAt));
  assert.equal(expired.gpEvidence.confirmation, undefined);
  assert.equal(expired.gpEvidence.policy, undefined);
  assert.equal(expired.billingBadge, "Confirm fees first");
});

test("nearby GP search stays nearest first at 25 km, with counts before pagination", () => {
  const params = { q: "Glen Huntly VIC 3163", category: "gp" };
  const full = searchClinics({ ...params, radiusKm: 25, limit: 5000 });
  const first = searchClinics({ ...params, limit: 2 });
  assert.equal(first.total, full.results.length);
  assert.deepEqual(first.results, full.results.slice(0, 2));
  assert(first.total > first.localCount);
  assert(full.results.every((c, i, a) => c.distanceKm <= 25 && (!i || c.distanceKm >= a[i - 1].distanceKm)));
  assert.deepEqual(first.billingCounts, full.billingCounts);
  assert.equal(first.billingCounts.all, first.total);
  assert.equal(
    gp.billingOptions.reduce((sum, k) => sum + first.billingCounts[k], 0),
    first.total,
  );
  for (const billing of gp.billingOptions) {
    const view = searchClinics({ ...params, billing, limit: 3 });
    assert.equal(view.total, full.billingCounts[billing]);
    assert.deepEqual(view.billingCounts, full.billingCounts);
    assert(view.results.every((r) => gp.billingGroup(r.gpEvidence) === billing));
  }
  const local = searchClinics({ ...params, localOnly: true });
  assert(local.results.every((c) => c.suburb.toLowerCase() === "glen huntly"));
  assert.equal(local.total, full.localCount);
  const postal = searchClinics({ q: "3163", category: "gp", localOnly: true });
  assert(postal.results.some((c) => c.suburb === "Carnegie"));
  assert(postal.results.every((c) => c.postcode === "3163"));
  assert(postal.postcodeAreas.some((a) => a[0] === "Murrumbeena"));
});

test("only clear GP rules may match the chosen card, child's age or weekend", () => {
  const group = {
    state: "conditional",
    government: false,
    conditions: { childUnder: 16, pension: true, weekdaysOnly: true },
  };
  assert.equal(gp.visitMatches(group, "child"), true);
  assert.equal(gp.visitMatches(group, "age16"), false);
  assert.equal(gp.visitMatches({ ...group, conditions: { childUnder: 17 } }, "age16"), true);
  assert.equal(gp.visitMatches({ ...group, conditions: { childUnder: 12 } }, "child"), false);
  assert.equal(gp.visitMatches(group, "pension"), true);
  assert.equal(gp.visitMatches(group, "healthCare"), false);
  assert.equal(gp.visitMatches(group, "pension", true), false);
  assert.equal(gp.visitMatches({ ...group, conditions: { dvaGold: true } }, "dva"), true);
  assert.equal(gp.visitMatches({ ...group, state: "government_only", government: true }, "dva"), false);
  assert.equal(gp.visitMatches({ ...group, state: "review" }, "child"), false);
  assert.equal(gp.visitMatches({ ...group, state: "private" }, "child"), false);
  assert.equal(gp.visitMatches({ ...group, conditions: undefined }, "child"), false);
  assert.equal(gp.visitMatches(undefined, "pension"), false);
  const official = { ...group, confirmation: { billing: "conditional", healthCare: true } };
  assert.equal(gp.billingGroup(official), "conditional");
  assert.equal(gp.visitMatches(official, "healthCare"), true);
  assert.equal(gp.visitMatches(official, "pension"), false);
  assert.equal(gp.sourceMatches(official, "clinic"), true);
  assert.equal(gp.sourceMatches(group, "clinic"), false);
  assert.equal(gp.sourceMatches({ ...group, government: true, state: "consistent" }, "matched"), false);
  assert.equal(
    gp.sourceMatches(
      { ...group, government: true, state: "consistent", feeUrl: "https://example.org/fees" },
      "matched",
    ),
    true,
  );
});

test("reviewed website rules expire and never become clinic endorsements", () => {
  const data = {
    key: "test-01",
    name: "Example",
    slug: "example",
    postcode: "3163",
    government: false,
    state: "conditional",
    checkedAt: "2026-12-15",
    policy: { en: "Under 16", zh: "未满16岁" },
    prefill: { billing: "conditional", childUnder: 16, unreviewedField: "exclude" },
    dvaGold: true,
  };
  const items = [{ name: data.name, slug: data.slug, postcode: data.postcode, category: "gp", state: "VIC" }];
  const now = Date.parse("2026-12-15T01:00:00Z");
  const add = (changes) =>
    gp.applyGPFees(
      items,
      [],
      lib.DATASET_STATS,
      { governmentAsOf: data.checkedAt, practices: [{ ...data, ...changes }] },
      {},
      now,
    ).clinics[0];
  const active = add({});
  assert.equal(gp.visitMatches(active.gpEvidence, "child"), true);
  assert.equal(gp.visitMatches(active.gpEvidence, "dva"), true);
  assert.equal(gp.sourceMatches(active.gpEvidence, "clinic"), false);
  assert(!JSON.stringify(active).includes("unreviewedField"));
  assert.equal(add({ policy: undefined }).gpEvidence.conditions, undefined);
  assert.equal(add({ prefill: {} }).gpEvidence.conditions, undefined);
  const expired = gp.currentGP(active, Date.parse("2027-01-29T00:00:00Z"));
  assert.equal(gp.billingGroup(expired.gpEvidence), "review");
  assert.equal(expired.gpEvidence.conditions, undefined);
  assert.equal(gp.visitMatches(expired.gpEvidence, "child"), false);
});

test("map and list use the same combined GP filters and reject unknown options", async () => {
  const route = compileModule("src/app/api/clinics/route.ts", (path) =>
    path === "next/server" ? { NextResponse: Response } : path.endsWith("gp-fees") ? gp : lib,
  );
  function submit(fields) {
    return route.POST(
      new Request("https://truebulkbill.com.au/api/clinics", { method: "POST", body: new URLSearchParams(fields) }),
    );
  }
  const values = {
    q: "Glen Huntly VIC 3163",
    category: "gp",
    visitor: "child",
    evidence: "government",
    billing: "general",
    radiusKm: "25",
  };
  const list = await submit({ ...values, limit: "3" });
  assert.equal(list.headers.get("cache-control"), "private, no-store");
  const a = await list.json(),
    b = await (await submit({ ...values, mode: "map" })).json();
  assert.equal(a.total, b.total);
  assert(a.total > 3);
  assert.equal(b.results.length, a.total);
  assert.deepEqual(
    a.results.map((r) => r.id),
    b.results.slice(0, 3).map((r) => r.id),
  );
  for (const key of ["visitor", "billing", "evidence"]) {
    assert.equal((await submit({ ...values, [key]: "wrong" })).status, 400);
  }
  assert.equal((await submit({ ...values, category: "mental-health" })).status, 400);
  const extra = await (await submit({ q: "3163", visitor: "child" })).json();
  assert(extra.results.every((c) => c.category === "gp"));
});

test("quote compares one clinic fee with one rebate using cents", () => {
  const { quotedGap } = compileModule("src/lib/fee-quote.ts");
  assert.equal(quotedGap("85.75", "42.30"), 43.45);
  assert.equal(quotedGap("90", "40"), 50);
  assert.equal(quotedGap("0", "0"), 0);
  for (const v of ["", "-1", "4.123", "1e3", "NaN", "Infinity", " "]) assert.equal(quotedGap(v, "0"), null);
  assert.equal(quotedGap("35", "40"), null);
});
