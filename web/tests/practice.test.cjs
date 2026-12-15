const { test } = require("node:test");
const assert = require("node:assert/strict");
const lib = import("../src/lib/practice-reviews.mjs");
const clinic = { key: "ab0123456789abcd1234", name: "Example GP", address: "5 Example Street" };
const day = 86400000;

async function fixture() {
  const { makeInvite, handlePractice, blankPolicy } = await lib;
  const invite = makeInvite(clinic);
  const store = {
    version: 1,
    record: invite.record,
    async read(id) {
      return id === invite.id ? { version: this.version, record: structuredClone(this.record) } : null;
    },
    async save(id, record, version) {
      if (id !== invite.id || version !== this.version) return false;
      this.version++;
      this.record = record;
      return true;
    },
  };
  function request(method = "GET", payload = undefined, token = invite.token) {
    return handlePractice(
      new Request("https://example.test/api/practice", {
        method,
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: payload === undefined ? undefined : JSON.stringify(payload),
      }),
      () => store,
    );
  }
  const body = {
    attested: true,
    policy: {
      ...blankPolicy,
      billing: "conditional",
      childUnder: 16,
      standardFee: 88.55,
      note: "Private operator note",
    },
  };
  return { request, store, invite, body };
}

test("invite is clinic-scoped and cannot be recovered from stored or public response data", async () => {
  const { digest, makeInvite } = await lib;
  const { request, store, invite } = await fixture();
  assert.notEqual(makeInvite(clinic).token, invite.token);
  assert.equal(invite.id, digest(invite.token));
  assert(!JSON.stringify(store.record).includes(invite.token));
  const get = await request();
  assert.equal(get.status, 200);
  assert.match(get.headers.get("Cache-Control"), /private, no-store/);
  const result = await get.json();
  assert.deepEqual(Object.keys(result).sort(), ["clinic", "confirmedAt", "policy"]);
  assert.equal(result.clinic.name, clinic.name);
  store.record.policy.standardFee = 55;
  assert.equal((await (await request()).json()).policy.standardFee, null);
  assert.equal((await request("GET", undefined, makeInvite(clinic).token)).status, 401);
  assert.equal((await request("GET", undefined, "")).status, 401);
  store.record.state = "revoked";
  assert.equal((await request()).status, 401);
  store.record.state = "invited";
  store.record.expiresAt = new Date(Date.now() - 1).toISOString();
  assert.equal((await request()).status, 401);
});

test("only accepts an attested, bounded policy for this practice", async () => {
  const { request, store, body } = await fixture();
  const invalid = [
    { ...body, attested: false },
    { ...body, clinic: { name: "Different" } },
    { ...body, state: "approved" },
    ...[
      { note: "x".repeat(455) },
      { note: "<bad>" },
      { standardFee: -1 },
      { standardFee: 50.003 },
      { standardFee: "100" },
      { pension: "no" },
      { childUnder: 25 },
      { childUnder: null, note: "" },
      { billing: "all" },
      { billing: "fake" },
      { confirmedAt: new Date() },
      { note: "x".repeat(6000) },
    ].map((diff) => ({ ...body, policy: { ...body.policy, ...diff } })),
  ];
  for (const bad of invalid) assert.equal((await request("POST", bad)).status, 400);
  assert.equal(store.record.state, "invited");
  assert.equal((await request("POST", body)).status, 202);
  assert.equal(store.record.state, "pending");
  assert.equal(store.record.key, clinic.key);
  assert.equal((await request()).status, 409);
  assert.equal((await request("POST", body)).status, 409);
});

test("concurrent submissions create exactly one pending record, never an official update", async () => {
  const { approvedSnapshot } = await lib;
  const { request, store, body } = await fixture();
  const statuses = await Promise.all([request("POST", body), request("POST", body)]);
  assert.deepEqual(statuses.map((x) => x.status).sort(), [202, 409]);
  assert.deepEqual(approvedSnapshot([store.record]), {});
});

test("identity and editorial review required, notes excluded, expiry and withdrawal respected", async () => {
  const { approvedSnapshot } = await lib;
  const { request, store, body } = await fixture();
  await request("POST", body);
  const start = Date.parse(store.record.submittedAt);
  const now = start + 2 * day;
  const approved = {
    ...store.record,
    state: "approved",
    identityChecked: true,
    summary: "Under 16 on weekdays.",
    reviewedAt: new Date(start + day).toISOString(),
  };
  for (const change of [
    { attested: false },
    { identityChecked: false },
    { summary: "" },
    { summary: "There is a $70 fee." },
    { summary: "AUD 75" },
    { summaryZh: "收取 60 澳元" },
    { summaryZh: "＄25" },
    { state: "rejected" },
    { reviewedAt: new Date(now + 1).toISOString() },
    { policy: { ...body.policy, billing: "unknown", childUnder: null } },
  ]) {
    assert.deepEqual(approvedSnapshot([{ ...approved, ...change }], now), {});
  }
  const snapshot = approvedSnapshot([approved], now);
  assert.equal(Object.hasOwn(snapshot[clinic.key], "standardFee"), false);
  assert.equal(snapshot[clinic.key].childUnder, 16);
  assert(!JSON.stringify(snapshot).includes("Private operator note"));
  assert(!JSON.stringify(snapshot).includes("Example Street"));
  assert.deepEqual(approvedSnapshot([approved], start + 90 * day), {});
  const withdrawal = { ...approved, state: "withdrawn", reviewedAt: new Date(now).toISOString() };
  assert.deepEqual(approvedSnapshot([withdrawal, approved], now), {});
});

test("private backend failure does not expose the error or accept a submission", async () => {
  const { makeInvite, handlePractice } = await lib;
  const { token } = makeInvite(clinic);
  const response = await handlePractice(
    new Request("https://example.test/api/practice", { headers: { authorization: "Bearer " + token } }),
    () => {
      throw Error("private details");
    },
  );
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {});
});

test("invitation URLs must match the exact project deployment and environment", async () => {
  const { invitationOrigin } = await lib;
  const preview = "https://truebulkbill-abc123def-hanm8s-projects.vercel.app";
  assert.equal(invitationOrigin("production"), "https://truebulkbill.com.au");
  assert.equal(invitationOrigin("preview", preview), preview);
  assert.equal(invitationOrigin("development"), "http://localhost:3000");
  for (const value of [
    preview.replace("hanm8s-projects", "other"),
    preview + ".example",
    preview + "/path",
    preview + "?redirect=x",
    preview.replace("https", "http"),
  ])
    assert.throws(() => invitationOrigin("preview", value));
  assert.throws(() => invitationOrigin("production", preview));
  assert.throws(() => invitationOrigin("preview", "https://truebulkbill.com.au"));
});
