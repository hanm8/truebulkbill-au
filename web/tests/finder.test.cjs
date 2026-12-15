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
