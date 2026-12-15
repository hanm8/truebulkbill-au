const { test } = require("node:test");
const assert = require("node:assert/strict");
const { decorate, subset, scopeRows, quoteCsv } = require("./review-filters.js");

const now = Date.parse("2026-12-16T07:00:00Z");
const sample = {
  area: "Glen Huntly",
  pc: "3163",
  name: "Example",
  address: "Test Street",
  visible: true,
  match: "conditional",
  fee: "https://example.org/",
  checked: "2026-12-15",
  manual: true,
  extra: true,
};
const record = {
  ...sample,
  confirmation: {
    confirmedAt: "2026-12-15T00:00:00Z",
    reviewedAt: "2026-12-15T05:00:00Z",
    expiresAt: "2027-01-01T00:00:00Z",
    billing: "private",
  },
};

test("queries combine with publication, billing, source and collection status", () => {
  const data = [
    sample,
    record,
    { ...sample, visible: false, extra: false, match: "review", duplicate: true },
    { ...sample, pc: "3000", area: "Melbourne" },
  ].map((x) => decorate(x, now));
  assert.equal(
    scopeRows(subset(data, { q: "glen 3163", source: "manual", billing: "conditional" }), "listed").length,
    1,
  );
  assert.equal(subset(data, { q: "Glen Huntly", work: "duplicate", billing: "review" }).length, 1);
  assert.equal(scopeRows(subset(data, { q: "3163", billing: "private" }), "official").length, 1);
  assert.equal(scopeRows(subset(data, { q: "3163", billing: "conditional" }), "official").length, 0);
  assert.equal(scopeRows(subset(data, { q: "3163" }), "unlisted").length, 1);
});
test("expiry, internal review and booking links cannot grant clinic confirmation", () => {
  const invalid = [
    { ...record, visible: false },
    { ...sample, booking: "https://example.org" },
    { ...record, confirmation: { ...record.confirmation, reviewedAt: null } },
  ];
  for (const item of invalid) assert.equal(decorate(item, now).approved, false);
  const old = decorate(record, Date.parse("2027-02-03"));
  assert(!old.approved);
  assert.equal(old.billing, "review");
});
test("spreadsheet export safely quotes formulas and commas", () => {
  assert.equal(quoteCsv(" =2+2"), '"\' =2+2"');
  assert.equal(quoteCsv('A, "B"'), '"A, ""B"""');
});
