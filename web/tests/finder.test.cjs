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
test("postcodes retain leading zeros and places lacking a listing can use a postcode centre", () => {
  const darwin = searchClinics({ q: "0800" });
  assert.match(darwin.resolvedLocation, /NT 0800/);
  assert(darwin.total > 0);
  const nearby = searchClinics({ q: "Box Hill South VIC 3128" });
  assert(nearby.total > 0);
  assert(nearby.approximate);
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
