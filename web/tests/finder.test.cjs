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
test("postcodes are places, never substrings in street numbers", () => {
  const find = (q) => searchClinics({ q, category: "gp", limit: 5 });
  for (const q of ["316", "123", "99999", "3163 NSW", "VIC 316", "9999"]) {
    assert.equal(find(q).total, 0, q);
  }
  const postcode = find("3163");
  assert.equal(postcode.postcodeAreas.length, 3);
  for (const q of ["3163 VIC", "VIC 3163", "VIC, 3163, Australia", "3163 Australia"]) {
    assert.deepEqual(find(q), postcode, q);
  }
  for (const q of ["3163 Carnegie", "Carnegie 3163 VIC", "3163 Carnegie VIC"]) {
    assert.deepEqual(find(q), find("Carnegie VIC 3163"), q);
  }
  assert.deepEqual(find("Glen Huntley"), find("Glen Huntly"));
  assert.deepEqual(find("NT 0800"), find("0800"));
});
test("an exact suburb list never invents a zero distance for a whole suburb", () => {
  const { exact, nearby } = getClinicsForSuburb("vic", "box-hill");
  assert(exact.length > 1);
  assert(exact.every((c) => c.distanceKm === undefined));
  assert(nearby.every((c) => c.distanceKm >= 0 && c.distanceKm <= 10));
  assert(nearby.every((c, i) => i === 0 || c.distanceKm >= nearby[i - 1].distanceKm));
});
test("suburb GP pages use the finder’s nearest five, even across suburb boundaries", () => {
  for (const q of ["Box Hill VIC 3128", "South Brisbane QLD 4101", "Murrumbeena VIC 3163"]) {
    const { result, localOnly } = lib.gpAreaResults(q);
    assert.equal(localOnly, false);
    assert.deepEqual(result, searchClinics({ q, category: "gp", limit: 5 }));
    assert(result.results.length > 0);
    if (!q.startsWith("Box Hill")) assert.notEqual(result.results[0].suburb, result.localArea);
  }
});
test("a street or shopping centre cannot displace an address locality and break a clinic link", () => {
  const original = require("../src/data/clinics.json");
  for (const [text, name] of [
    ["17 Woodford Street", "Maclean"],
    ["via Alice Springs", "Ampilatwatja"],
    ["141 Maudsland Road", "Oxenford"],
  ]) {
    const raw = original.find((c) => c.address.includes(text) && c.category === "gp");
    assert(raw);
    const clinic = lib.getClinicBySlug(raw.slug);
    assert.equal(clinic.suburb, name);
    for (const k of ["id", "slug", "lat", "lng", "address", "postcode"]) assert.equal(clinic[k], raw[k]);
  }
  const alice = lib.getSuburb("nt", "alice-springs");
  assert.equal(alice.postcode, "0870");
  assert.equal(searchClinics({ q: "Alice Springs" }).resolvedLocation, "Alice Springs NT 0870");
  assert.equal(lib.getSuburb("nsw", "woodford").postcode, "2778");
  assert(!searchClinics({ q: "Woodford NSW", category: "gp" }).results.some((c) => c.postcode === "2463"));
});
test("grouping clinics by their address preserves directory counts and existing URLs", () => {
  const base = require("../src/data/suburbs.json");
  for (const s of base) assert(lib.getSuburb(s.stateSlug, s.suburbSlug));
  const totals = new Map();
  for (const c of lib.ALL_CLINICS) {
    const place = lib.getSuburb(c.state.toLowerCase(), c.suburbSlug);
    assert(place, c.name);
    const counts = totals.get(place) || { total: 0, gp: 0 };
    counts.total++;
    if (c.category === "gp") counts.gp++;
    totals.set(place, counts);
  }
  for (const s of lib.ALL_SUBURBS) {
    assert.deepEqual(totals.get(s), { total: s.totalClinics, gp: s.gpCount }, s.suburb);
  }
  assert.equal(totals.size, lib.DATASET_STATS.totalSuburbs);
});
test("wide rural areas retain local addresses beyond the default radius without changing a GPS search", () => {
  const q = "Broken Hill NSW 2880";
  const nearby = searchClinics({ q, category: "gp" });
  assert.equal(nearby.total, 0);
  assert.equal(nearby.localOutsideRadius, true);
  const area = lib.gpAreaResults(q);
  assert.equal(area.localOnly, true);
  assert(area.result.total > 0);
  assert.equal(area.result.addressOnly, true);
  assert(area.result.results.every((c) => c.suburb.toLowerCase() === "broken hill" && c.distanceKm == null));
  assert.deepEqual(area.result, searchClinics({ q, category: "gp", localOnly: true, limit: 5 }));
  const gps = searchClinics({ lat: -32.321087, lng: 141.55287, category: "gp" });
  assert.equal(gps.total, 0);
  assert.equal(gps.localOutsideRadius, undefined);
});
test("clinic-derived reference points never put a patient at a practice", () => {
  const result = searchClinics({ q: "Erina Fair NSW 2250", category: "gp" });
  assert.equal(result.listingCentre, true);
  assert(!result.results.some((c) => c.distanceKm === 0));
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
    const distance = lib.haversineKm(lat, lng, c.lat, c.lng);
    const precision = distance < 1 ? 100 : 10;
    assert.equal(c.distanceKm, Math.round(distance * precision) / precision);
    const distances = area.results.map((row) => lib.haversineKm(lat, lng, row.lat, row.lng));
    assert(
      distances.every((km, i) => !i || km >= distances[i - 1]),
      name + " nearest first before rounding",
    );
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
  assert.equal(gp.gpLabel(result.gpEvidence, "zh"), "可免自付");
  const privateClinic = render({ [key]: { ...confirmed, billing: "private", standardFee: 90 } });
  assert.doesNotMatch(privateClinic.billingNote, /\$/);
  assert.equal(Object.hasOwn(privateClinic.gpEvidence.confirmation, "standardFee"), false);
  assert.equal(render({ [key]: { ...confirmed, summary: "Gap $90" } }).gpEvidence.confirmation, undefined);
  assert.equal(privateClinic.billingBadge, "Fee applies");
  const warmExpired = gp.currentGP(result, Date.parse(confirmed.expiresAt));
  assert.equal(warmExpired.gpEvidence.confirmation, undefined);
  assert.equal(warmExpired.billingStatus, "medicare_eligible_confirm_bulk_bill");
  const expired = render({ [key]: confirmed }, Date.parse(confirmed.expiresAt));
  assert.equal(expired.gpEvidence.confirmation, undefined);
  assert.equal(expired.gpEvidence.policy, undefined);
  assert.equal(expired.billingBadge, "Check with clinic");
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
      new Request("https://truebulkbill.com.au/api/clinics", {
        method: "POST",
        body: new URLSearchParams(fields),
      }),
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
  for (const key of ["visitor", "billing", "evidence", "age", "card", "day"]) {
    assert.equal((await submit({ ...values, [key]: "wrong" })).status, 400);
  }
  for (const invalid of [
    { lat: "-37", lng: "bad" },
    { lng: "145" },
    { lat: "92", lng: "145" },
    { lat: "-37", lng: "181" },
    { lat: " ", lng: "145" },
    { day: "sat", weekendOnly: "true" },
    { visitor: "child", age: "age16" },
    { card: "unknown" },
    { day: "tomorrow" },
  ])
    assert.equal((await submit(invalid)).status, 400);
  const visit = { q: "Glen Huntly VIC 3163", age: "child", card: "healthCare", day: "sat" };
  const filtered = await (await submit({ ...visit, limit: "5" })).json();
  const pins = await (await submit({ ...visit, mode: "map" })).json();
  assert.equal(filtered.total, pins.total);
  assert(filtered.total > 0);
  for (const [index, c] of filtered.results.entries()) {
    const pin = pins.results[index];
    assert.equal(pin.id, c.id);
    assert.equal(pin.distanceKm, c.distanceKm);
    assert.equal(pin.billingBadge, c.billingBadge);
    assert.equal(pin.gpEvidence.appointment.day, "sat");
    assert.deepEqual(gp.visitRules(pin.gpEvidence), gp.visitRules(c.gpEvidence));
    assert(gp.openOn(c, "sat"));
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

test("coordinates return the true nearest five across suburb borders, including ties hidden by display rounding", () => {
  const { formatClinicDistance } = compileModule("src/lib/clinic-distance.ts");
  assert.equal(formatClinicDistance(0.001, "en"), "< 10 m");
  assert.equal(formatClinicDistance(0.339, "zh"), "340 米");
  assert.equal(formatClinicDistance(1.477, "en"), "1.5 km");
  assert.equal(formatClinicDistance(0.999, "zh"), "1 公里");
  const places = require("../src/data/postcodes_index.json")["3163"];
  for (const [, , lat, lng] of places) {
    const distance = (c) => lib.haversineKm(lat, lng, c.lat, c.lng);
    const expected = lib.ALL_CLINICS.filter((c) => c.category === "gp" && distance(c) <= 25).sort(
      (a, b) => distance(a) - distance(b),
    );
    for (const limit of [5, 10, 120]) {
      const finder = searchClinics({ category: "gp", lat, lng, limit });
      assert.equal(finder.total, expected.length);
      assert.deepEqual(
        finder.results.map((c) => c.id),
        expected.slice(0, limit).map((c) => c.id),
      );
      assert.equal(finder.localArea, undefined);
    }
  }
});

test("weekend opening hours cannot grant no-gap status or override a published day exception", () => {
  const general = { state: "consistent", government: true };
  const base = {
    category: "gp",
    gpEvidence: general,
    openSunday: true,
    billingStatus: "100_percent_bulk_billing",
  };
  assert.equal(gp.openOn(base, "sun"), true);
  assert.equal(gp.openOn(base, "sat"), false);
  const check = gp.withAppointment(base, "sun");
  assert.equal(gp.billingGroup(check.gpEvidence), "review");
  assert.notEqual(check.billingStatus, "100_percent_bulk_billing");
  assert.match(gp.visitRules(check.gpEvidence)[0].en, /Call.*Sunday/);
  const practice = {
    ...base,
    open7Days: true,
    gpEvidence: { ...general, hours: { sat: "listed", sun: "closed" } },
  };
  assert.equal(gp.openOn(practice, "sun"), false);
  assert.equal(gp.billingGroup(gp.withAppointment(practice, "sat").gpEvidence), "general");
  const limited = {
    ...base,
    gpEvidence: {
      state: "conditional",
      government: false,
      conditions: { childUnder: 16, weekdaysOnly: true },
      hours: { sat: "paid", sun: "open" },
      policy: {
        lines: [
          { kind: "age", zh: "未满16岁", en: "Under 16" },
          { kind: "paid", zh: "周六收费", en: "Saturday fee" },
        ],
      },
    },
  };
  const paid = gp.withAppointment(limited, "sat");
  assert.equal(gp.billingGroup(paid.gpEvidence), "private");
  assert.deepEqual(
    gp.visitRules(paid.gpEvidence).map((r) => r.kind),
    ["paid"],
  );
  assert.equal(gp.gpNote(paid.gpEvidence, "zh"), "周六收费");
  assert.match(gp.gpNote(gp.withAppointment(limited, "sun").gpEvidence, "en"), /weekdays only/);
  assert.equal(gp.billingGroup(limited.gpEvidence), "conditional");
});

test("age and card offer separate routes, with no invented DVA entitlement", () => {
  const conditional = { state: "conditional", conditions: { childUnder: 16, pension: true } };
  assert.equal(gp.matchesPatient(conditional, "child", "medicare"), true);
  assert.equal(gp.matchesPatient(conditional, "age16", "medicare"), false);
  assert.equal(gp.matchesPatient(conditional, "age16", "pension"), true);
  assert.equal(gp.matchesPatient(conditional, "adult", "healthCare"), false);
  assert.equal(gp.matchesPatient(conditional, "child", "dva"), false);
  assert.equal(gp.matchesPatient({ ...conditional, conditions: { dvaGold: true } }, "adult", "dva"), true);
  assert.equal(gp.matchesPatient({ state: "government_only" }, "adult", "dva"), false);
  assert.equal(gp.matchesPatient({ state: "review" }, "adult", "medicare"), false);
  assert.equal(gp.billingGroup({ state: "conditional" }), "review");
});

test("published conditions describe actual criteria in both languages without fee amounts", () => {
  const { practices } = require("../src/data/gp-fees.json");
  const conditionals = practices.filter((r) => r.state === "conditional");
  assert(conditionals.length);
  for (const c of practices) {
    assert.doesNotMatch(JSON.stringify(c.policy ?? {}), /[$＄]|\bAUD\b|\d\s*(?:澳元|元|澳币|dollars?)/iu);
    assert.equal(Object.hasOwn(c, "standardFee"), false);
    if (c.state === "conditional") {
      assert(
        c.policy?.lines?.some((line) => ["age", "card", "doctor"].includes(line.kind)),
        c.name,
      );
      for (const row of c.policy.lines) assert(row.zh && row.en);
    }
  }
  const now = Date.parse("2026-12-16T12:00:00Z");
  const update = {
    billing: "all",
    standardFee: 87,
    note: "private",
    summary: "All eligible visits.",
    confirmedAt: "2026-12-01",
    reviewedAt: "2026-12-02",
    expiresAt: "2027-01-15",
    newPatients: "unknown",
  };
  const safe = gp.activeConfirmation(update, now);
  assert(safe && !("standardFee" in safe) && !("note" in safe));
  assert.equal(gp.activeConfirmation({ ...update, summaryZh: "收费 30 澳元" }, now), undefined);
  assert.equal(gp.activeConfirmation({ ...update, summary: "Fee $35" }, now), undefined);
});

test("clinic details give one short call reminder without repeating clinic-specific guidance", () => {
  const general = { state: "government_only", government: true };
  const standard = gp.detailVisitRules(general);
  assert.equal(standard.filter((line) => line.kind === "phone").length, 1);
  assert.equal(standard.at(-1).en, "You may need to call the clinic to confirm.");
  assert.equal(standard.at(-1).zh, "可能需要致电诊所确认。");
  assert(!gp.visitRules(general).some((line) => line.kind === "phone"));
  const review = { state: "review" };
  assert.deepEqual(gp.detailVisitRules(review), [gp.callToConfirm]);
  const rule = { kind: "phone", en: "Call to check Saturday hours.", zh: "周六营业时间请电话确认。" };
  assert.deepEqual(gp.detailVisitRules({ ...review, policy: { lines: [rule] } }), [rule]);
  for (const clinic of lib.ALL_CLINICS.filter((c) => c.category === "gp")) {
    const lines = gp.detailVisitRules(clinic.gpEvidence);
    assert(lines.filter((l) => l.kind === "phone").length <= 1, clinic.slug);
  }
});
