// Run from web with node --test tests/*.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
const code = ts.transpileModule(fs.readFileSync("src/lib/clinics.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText;
const lib = {};
new Function("exports", "require", code)(lib, (path) =>
  path === "./states" ? {} : require("../src/" + path.slice(2)),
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

test("3163 lists three suburbs even though only Carnegie has clinic listings", () => {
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
