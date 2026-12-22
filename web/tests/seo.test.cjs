const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

// Load the actual Next metadata modules with the application's @/ alias.
const src = path.resolve(__dirname, "../src");
const modules = new Map();
function load(file) {
  if (file.endsWith(".json")) return require(file);
  if (modules.has(file)) return modules.get(file);
  const code = ts.transpileModule(fs.readFileSync(file + ".ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const exports = {};
  modules.set(file, exports);
  new Function("exports", "require", code)(exports, (name) => {
    if (name.startsWith("@/")) return load(path.join(src, name.slice(2)));
    if (name.startsWith(".")) return load(path.resolve(path.dirname(file), name));
    return require(name);
  });
  return exports;
}
const directory = load(path.join(src, "lib/clinics"));
const { promoteClinic } = load(path.join(src, "lib/search-index"));
const { suburbMetadata, clinicMetadata } = load(path.join(src, "lib/directory-metadata"));
const { DATASET_STATS } = directory;
const { SITE_URL } = load(path.join(src, "lib/i18n"));
const entries = load(path.join(src, "app/sitemap")).default();
const byUrl = new Map(entries.map((entry) => [entry.url, entry]));
const hasPath = (p) => byUrl.has(SITE_URL + p);

test("every submitted URL is unique and in a complete reciprocal language pair", () => {
  assert.equal(entries.length, byUrl.size);
  assert(hasPath("/") && hasPath("/zh"));
  for (const entry of entries) {
    const languages = entry.alternates.languages;
    assert.deepEqual(Object.keys(languages).sort(), ["en-AU", "x-default", "zh-Hans-AU"]);
    assert.equal(languages["x-default"], languages["en-AU"]);
    assert.notEqual(languages["en-AU"], languages["zh-Hans-AU"]);
    assert(Object.values(languages).includes(entry.url));
    for (const url of Object.values(languages)) assert.deepEqual(byUrl.get(url)?.alternates.languages, languages);
    assert(!("lastModified" in entry), "a build timestamp is not a page modification date");
    assert.doesNotMatch(new URL(entry.url).pathname, /\/(api|practice|tbc)(\/|$)/);
    assert.equal(new URL(entry.url).search, "");
  }
});

test("keep small and remote localities, plus the authored GP page even without a local GP", () => {
  const { ALL_CLINICS, ALL_SUBURBS } = directory;
  assert.equal(DATASET_STATS.totalClinics, ALL_CLINICS.length);
  assert.equal(DATASET_STATS.totalSuburbs, ALL_SUBURBS.length);
  const keys = new Set(ALL_CLINICS.map((c) => "/" + c.state.toLowerCase() + "/" + c.suburbSlug));
  for (const s of ALL_SUBURBS) {
    const route = "/" + s.stateSlug + "/" + s.suburbSlug;
    assert(keys.has(route) && hasPath(route) && hasPath("/zh" + route), route);
  }
  assert(hasPath("/vic/murrumbeena/bulk-billing-gp"));
  assert(hasPath("/nt/lajamanu"));
  assert(directory.hasLocality({ suburbSlug: "darwin", postcode: "0800" }));
  assert(!directory.hasLocality({ suburbSlug: "tbc", postcode: "0800" }));
  assert(!directory.hasLocality({ suburbSlug: "darwin", postcode: "" }));
  for (const [state, count] of Object.entries(DATASET_STATS.byState)) {
    assert.equal(count, ALL_CLINICS.filter((c) => c.state === state).length);
  }
});

test("provisional addresses are preserved as records but excluded from discovery and directions", () => {
  for (const clinic of require("../src/data/clinics.json").filter((c) => !directory.hasClinicAddress(c))) {
    assert.equal(directory.getClinicBySlug(clinic.slug).id, clinic.id);
    assert(!directory.ALL_CLINICS.some((c) => c.id === clinic.id));
    assert(!hasPath("/clinic/" + clinic.slug));
    for (const lang of ["en", "zh"]) assert.equal(clinicMetadata(clinic.slug, lang).robots.index, false);
  }
  for (const s of directory.ALL_SUBURBS) assert(directory.hasLocality(s));
});

test("profile promotion requires a usable address, contact and current evidence", () => {
  const now = Date.parse("2026-12-16T01:00:00Z");
  const evidence = { state: "consistent", government: true, feeUrl: "https://example.org/fees", checkedAt: "2026-12-15" };
  const clinic = {
    name: "Example clinic", category: "gp", suburbSlug: "darwin", postcode: "0800",
    address: "1 Example St", phone: "0812345678", gpEvidence: evidence,
  };
  const eligible = (patch) => promoteClinic({ ...clinic, gpEvidence: { ...evidence, ...patch } }, now);
  assert(eligible({}));
  assert(!eligible({ government: false }));
  assert(!eligible({ state: "government_only" }));
  assert(!eligible({ state: "review" }));
  assert(!eligible({ state: "conditional" }));
  assert(!eligible({ state: "conditional", policy: { en: "Weekdays only", zh: " " } }));
  assert(eligible({ state: "conditional", policy: { en: "Weekdays only", zh: "仅限工作日" } }));
  for (const checkedAt of [undefined, "not dated", "2026-12-17", "2026-11-01"]) assert(!eligible({ checkedAt }));
  assert(!eligible({ feeUrl: "not a web link" }));
  for (const change of [{ category: "urgent-care" }, { address: "TBC" }, { phone: null }, { postcode: "" }]) {
    assert(!promoteClinic({ ...clinic, ...change }, now));
  }
  assert(promoteClinic({ ...clinic, phone: null, bookingUrl: "https://example.org/book" }, now));
  const confirmation = {
    billing: "conditional", newPatients: "unknown", confirmedAt: "2026-12-01",
    reviewedAt: "2026-12-02", expiresAt: "2027-01-01", summary: "Weekdays only",
  };
  assert(eligible({ state: "review", confirmation }));
  assert(!eligible({ state: "review", confirmation: { ...confirmation, expiresAt: "2026-12-14" } }));
});

test("selected profiles match the same canonical links and language targets as their HTML", () => {
  for (const c of directory.ALL_CLINICS) {
    const path = "/clinic/" + c.slug;
    assert.equal(hasPath(path), promoteClinic(c), c.slug);
    if (!hasPath(path)) continue;
    for (const lang of ["en", "zh"]) {
      const meta = clinicMetadata(c.slug, lang);
      const canonical = SITE_URL + (lang === "zh" ? "/zh" : "") + path;
      assert.equal(meta.alternates.canonical, canonical);
      assert.deepEqual(meta.alternates.languages, byUrl.get(canonical).alternates.languages);
      assert(meta.title.includes(c.name));
    }
  }
});

test("suburb snippets reflect real care types and avoid indexing a completely empty legacy route", () => {
  const place = directory.ALL_SUBURBS.find((s) => s.totalClinics === 1 && s.uccCount === 1);
  assert(place);
  const { exact } = directory.getClinicsForSuburb(place.stateSlug, place.suburbSlug);
  for (const lang of ["en", "zh"]) {
    const meta = suburbMetadata(place.stateSlug, place.suburbSlug, lang);
    assert.doesNotMatch(meta.title, /GP|家庭医生/);
    assert(meta.description.includes(exact[0].name));
    assert.deepEqual(meta.alternates.languages, byUrl.get(meta.alternates.canonical).alternates.languages);
    assert.equal(suburbMetadata("vic", "tbc", lang).robots.index, false);
    assert.equal(suburbMetadata("nt", "ranken", lang).robots.index, false);
    assert.equal(suburbMetadata("qld", "southport-park", lang).robots?.index, undefined);
  }
});

test("duplicate GP slugs stay reachable, with one canonical URL and one result per exact record", () => {
  const all = new Set(directory.ALL_CLINICS.map((c) => c.slug));
  for (const row of require("../src/data/clinics.json")) {
    const slug = directory.canonicalClinicSlug(row.slug);
    if (slug === row.slug) continue;
    const alias = directory.getClinicBySlug(row.slug);
    const primary = directory.getClinicBySlug(slug);
    assert.equal(alias.category, "gp");
    assert.deepEqual({ ...alias, id: primary.id, slug }, primary);
    assert(!all.has(row.slug) && all.has(slug));
    assert(!hasPath("/clinic/" + row.slug));
    for (const lang of ["en", "zh"]) {
      assert.deepEqual(clinicMetadata(row.slug, lang).alternates, clinicMetadata(slug, lang).alternates);
    }
  }
  const mri = directory.ALL_CLINICS.filter((c) => c.name === "Spectrum Medical Imaging" &&
    c.category === "mri-imaging" && c.suburb === "Randwick");
  assert.equal(mri.length, 2);
  assert.notEqual(mri[0].lspn, mri[1].lspn);
  for (const lang of ["en", "zh"]) {
    assert.notEqual(clinicMetadata(mri[0].slug, lang).title, clinicMetadata(mri[1].slug, lang).title);
  }
});

const { siteEntities, breadcrumbLd, clinicLd, clinicListLd } = load(path.join(src, "lib/jsonld"));

test("one root publisher and website with a public brand logo", () => {
  const [org, site] = siteEntities();
  assert.equal(org["@type"], "Organization");
  assert.deepEqual(org.address, { "@type": "PostalAddress", addressCountry: "AU" });
  assert.equal(site["@type"], "WebSite");
  assert.equal(site.url, SITE_URL + "/");
  assert.equal(site.publisher["@id"], org["@id"]);
  const logo = fs.readFileSync(path.join(__dirname, "../public", new URL(org.logo).pathname));
  assert.ok(logo.readUInt32BE(16) >= 112 && logo.readUInt32BE(20) >= 112);
});

test("localised clinic trail and listing share a clinic identity, without guessing hours", () => {
  const c = { name: "Test GP", slug: "test-gp", address: "2 Main St, Carnegie VIC 3163",
    suburb: "Carnegie", state: "VIC", postcode: "3163", open7Days: true };
  const clinic = clinicLd(c);
  assert.equal(clinic.address.streetAddress, "2 Main St");
  assert.equal(clinicLd({...c, address: "Suite 1, 2 Main St"}).address.streetAddress, "Suite 1, 2 Main St");
  assert.equal(clinic.telephone, undefined);
  assert.equal(clinic.openingHoursSpecification, undefined);
  for (const locale of ["en", "zh"]) {
    const trail = breadcrumbLd(locale, [
      {name: "Victoria", path: "/vic"}, {name: "Carnegie", path: "/vic/carnegie"},
      {name: c.name, path: "/clinic/test-gp"},
    ]).itemListElement;
    const list = clinicListLd(locale, "Carnegie", [c]);
    assert.deepEqual(trail.map(t => t.position), [1,2,3,4]);
    assert.equal(list.numberOfItems, 1);
    assert.equal(list.itemListElement[0].item["@id"], clinic["@id"]);
    assert.equal(list.itemListElement[0].item.url, trail[3].item);
    assert.equal(trail[3].item, SITE_URL + (locale === "zh" ? "/zh" : "") + "/clinic/test-gp");
  }
});

const { clinicSnippet } = load(path.join(src, "lib/clinic-snippet"));
const sample = {
  name: "Example Practice", suburb: "Eltham", state: "VIC", postcode: "3095", category: "gp",
  phone: "(03) 5550 1234", bookingProvider: "HotDoc", bookingUrl: "https://example.org/book",
};
const snippet = (evidence, lang = "en", fields = {}) =>
  clinicSnippet({ ...sample, ...fields, gpEvidence: evidence }, lang);

test("GP snippets distinguish directory listings, private fees and uncertain visits", () => {
  const listing = snippet({state:"government_only", government:true});
  assert.match(listing.title, /Example Practice – Bulk billing & booking in Eltham/);
  assert.match(listing.description, /Listed for bulk billing.*Medicare.*Book via HotDoc/);
  const check = snippet({state:"review", government:true});
  assert.match(check.description, /unconfirmed.*Call .*5550.*Book via HotDoc/);
  assert.match(snippet({state:"private"}).title, /Private billing/);
  assert.match(snippet({state:"consistent",government:true}).description, /eligible standard Medicare/);
  assert.doesNotMatch(snippet(undefined, "en", {phone:null, bookingUrl:null}).description, /Call|HotDoc|Book online/);
  assert.match(snippet({state:"review"}, "zh").description, /尚未核实.*致电/);
});

test("conditional snippets retain age, time and doctor exceptions and drop stale rules", () => {
  const policy = {en:"Under 16 only. Selected GPs on weekdays. Weekend fees apply.", zh:"未满 16 岁，仅限工作日指定医生。周末收费。"};
  const e = {state:"conditional",government:true,checkedAt:new Date().toISOString(),policy};
  for (const lang of ["en","zh"]) {
    const current = snippet(e, lang);
    assert(current.description.includes(policy[lang]));
    assert(current.description.includes("HotDoc"));
    const stale = snippet({...e, checkedAt:"2020-01-01"},lang);
    assert(!stale.description.includes(policy[lang]));
  }
});

test("all published snippets match real contact channels and preserve social metadata", () => {
  for (const c of directory.ALL_CLINICS.filter(directory.hasClinicAddress)) {
    for (const locale of ["en", "zh"]) {
      const m = clinicMetadata(c.slug, locale);
      assert(m.title.includes(c.name), c.slug);
      assert.equal(m.openGraph.title, m.title);
      assert.equal(m.openGraph.description, m.description);
      assert.doesNotMatch(m.description, /undefined|null|\$\d|100%/);
      if (!c.bookingUrl) assert.doesNotMatch(m.description, /Book via|Book online|在线预约|HotDoc/);
      if (c.category === "gp" && !c.phone) assert.doesNotMatch(m.description, /Call \(|致电 \(/);
      if (c.category.endsWith("-imaging")) assert.match(m.description, /referral|转诊/);
      if (c.category === "urgent-care") assert.match(m.description, /No appointment|无需预约/);
    }
  }
});

const {directoryMarkdown} = load(path.join(src, "lib/directory-markdown"));
const {detailVisitRules} = load(path.join(src, "lib/gp-fees"));
test("Markdown uses visible clinic rules and real booking channels in both languages", () => {
  for (const lang of ["en","zh"]) {
    const prefix=lang==="zh"?["zh"]:[];
    for(const c of [directory.ALL_CLINICS.find(c=>c.gpEvidence?.feeUrl && c.bookingUrl),
        directory.ALL_CLINICS.find(c=>c.category==="gp" && !c.bookingUrl)]) {
      assert.ok(c);
      const md=directoryMarkdown([...prefix,"clinic",c.slug+".md"]);
      const alt=clinicMetadata(c.slug,lang).alternates;
      assert.equal(md.source,alt.canonical);
      assert.equal(alt.types["text/markdown"],SITE_URL+"/read/"+[...prefix,"clinic",directory.canonicalClinicSlug(c.slug)+".md"].join("/"));
      for(const r of detailVisitRules(c.gpEvidence))assert.ok(md.body.includes(r[lang]),r[lang]);
      if(c.bookingUrl)assert.ok(md.body.includes(new URL(c.bookingUrl).href));
      else assert.doesNotMatch(md.body,/Book online|在线预约/);
      assert.doesNotMatch(md.body,/practiceKey|gpEvidence|latitude|longitude|\$\d/);
    }
    const area=directoryMarkdown([...prefix,"vic","carnegie.md"]);
    assert.equal(area.source,suburbMetadata("vic","carnegie",lang).alternates.canonical);
    const {exact,nearby}=directory.getClinicsForSuburb("vic","carnegie");
    for(const c of exact.concat(nearby))assert.ok(area.body.includes("/clinic/"+directory.canonicalClinicSlug(c.slug)));
  }
});
test("Markdown refuses private, missing and malformed paths",()=>{
  for(const parts of [["practice","admin.md"],["api","checkins.md"],["vic","../x.md"],["clinic","missing.md"],["vic","carnegie"],["zh","vic","carnegie.md","x"]])
    assert.equal(directoryMarkdown(parts),null);
});
