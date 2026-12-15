// Run from web with node --test tests/metrics.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
function compile(path, env) {
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exported = {};
  new Function("exports", ...Object.keys(env), code)(exported, ...Object.values(env));
  return exported;
}
test("only an anonymous allowlisted event reaches the project", async () => {
  const calls = [];
  const schema = compile("src/lib/measurement.ts", {});
  const { POST } = compile("src/app/api/metrics/route.ts", {
    require: () => schema,
    process: { env: { POSTHOG_PROJECT_TOKEN: "test" } },
    fetch: async (url, opts) => {
      calls.push(...JSON.parse(opts.body).batch);
      return { ok: true };
    },
  });
  const base = "https://truebulkbill.com.au";
  const post = (fields, headers = {}) => {
    const body = JSON.stringify({
      event: "clinic_action_clicked",
      page: "clinic",
      action: "call",
      sid: crypto.randomUUID(),
      ...fields,
    });
    return POST(
      new Request(base + "/api/metrics", {
        method: "POST",
        body,
        headers: {
          origin: base,
          "content-type": "application/json",
          "content-length": String(body.length),
          ...headers,
        },
      }),
    );
  };
  await post({ query: "secret", position: "secret", phone: "secret", url: "secret", note: "secret" });
  await post({ page: "secret" });
  await post({ event: "secret" });
  await post({ sid: "secret" });
  await post({}, { "sec-gpc": "1" });
  await post({}, { origin: "https://other.example" });
  await post({}, { "user-agent": "Googlebot" });
  assert.equal(calls.length, 1);
  assert(!JSON.stringify(calls).includes("secret"));
  assert.equal(calls[0].properties.action, "call");
  assert.equal(calls[0].properties.$geoip_disable, true);
  assert.equal(calls[0].properties.$process_person_profile, false);
  assert.equal(calls[0].properties.version, "finder_v1");
  await post({}, { "x-directory-test": "1" });
  assert.equal(calls[1].event, "directory_delivery_check");
  assert.equal(calls[1].properties.checked_event, "clinic_action_clicked");
  assert.equal(calls[1].properties.version, "qa");
  await post({}, { dnt: "1" });
  await post({}, { "content-length": "9999" });
  assert.equal(calls.length, 2);
  const safe = { event: "clinic_action_seen", page: "local", action: "book", sid: crypto.randomUUID() };
  await post({ batch: [safe, { ...safe, event: "unknown" }, { ...safe, action: "call", query: "secret" }] });
  await post({ batch: Array(13).fill(safe) });
  assert.deepEqual(
    calls.slice(2).map((e) => e.properties.action),
    ["book", "call"],
  );
  assert(!JSON.stringify(calls).includes("secret"));
});

test("a missing token or foreign analytics host cannot forward events", async () => {
  let count = 0;
  const schema = compile("src/lib/measurement.ts", {});
  for (const env of [{}, { POSTHOG_PROJECT_TOKEN: "test", POSTHOG_HOST: "https://other.example" }]) {
    const { POST } = compile("src/app/api/metrics/route.ts", {
      require: () => schema,
      process: { env },
      fetch: async () => {
        count++;
        return { ok: true };
      },
    });
    const base = "https://truebulkbill.com.au";
    const body = JSON.stringify({ event: "$pageview", page: "home", sid: crypto.randomUUID() });
    await POST(
      new Request(base + "/api/metrics", {
        method: "POST",
        body,
        headers: {
          origin: base,
          "content-type": "application/json",
          "content-length": String(body.length),
        },
      }),
    );
  }
  assert.equal(count, 0);
});

test("new fee pages report a broad context without suburb, price or patient data", () => {
  const calls = [];
  const location = { hostname: "truebulkbill.com.au", pathname: "", search: "" };
  const context = {
    navigator: { userAgent: "Browser" },
    location,
    document: { referrer: "", removeEventListener() {} },
    window: { clearTimeout() {}, removeEventListener() {} },
    innerWidth: 390,
    fetch: async (url, opts) => {
      assert.equal(url, "/api/metrics");
      calls.push(JSON.parse(opts.body));
    },
  };
  const { track } = compile("src/lib/track.ts", context);
  for (const [path, type] of [
    ["/zh/guides/who-is-eligible-for-bulk-billing", "eligibility_guide"],
    ["/guides/mixed-billing-vs-bulk-billing", "billing_comparison"],
    ["/vic/glen-huntly/bulk-billing-gp", "gp_area"],
    ["/clinic/private-place", "clinic"],
  ]) {
    location.pathname = path;
    track("clinic_action_clicked", { action: "book" });
    assert.equal(calls.at(-1).page, type);
    assert.equal(calls.at(-1).locale, path.startsWith("/zh/") ? "zh" : "en");
  }
  assert(!/3163|glen-huntly|private-place|child|healthCare|rebate/i.test(JSON.stringify(calls)));
});

test("operator opt-out survives navigation and fresh tabs, while automated visits are dropped", () => {
  const sent = [];
  const flags = new Map();
  const location = { hostname: "truebulkbill.com.au", pathname: "/", search: "?qa=1" };
  const navigator = { userAgent: "Browser" };
  const open = () => compile("src/lib/track.ts", {
    location, navigator, innerWidth: 1200,
    document: { referrer: "https://chatgpt.com/c/private", removeEventListener() {} },
    window: { clearTimeout() {}, removeEventListener() {}, localStorage: {
      getItem: k => flags.get(k), setItem: (k,v) => flags.set(k,v), removeItem: k => flags.delete(k),
    } },
    fetch: async (_url, opt) => sent.push(JSON.parse(opt.body)),
  });
  open().track("$pageview");
  location.search = "";
  open().track("clinic_action_clicked", { action: "book" });
  assert.equal(sent.length, 0);
  location.search = "?qa=0";
  open().track("$pageview");
  location.search = "";
  for (const agent of ["Chrome-Lighthouse", "ChatGPT-User", "HeadlessChrome", "Googlebot"]) {
    navigator.userAgent = agent;
    open().track("$pageview");
  }
  assert.equal(sent.length, 0);
  navigator.userAgent = "Browser";
  open().track("$pageview");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].source, "ai");
  assert.ok(!JSON.stringify(sent).includes("private"));
});

test("count only production lookups, without patient details or web session identifiers", async () => {
  const callbacks = [], calls = [];
  const env = { POSTHOG_PROJECT_TOKEN: "mock", VERCEL_ENV: "production" };
  const { countLookup } = compile("src/lib/agent-usage.ts", {
    require: () => ({ after: fn => callbacks.push(fn) }),
    process: { env },
    fetch: async (url, opt) => calls.push(JSON.parse(opt.body).batch[0]),
  });
  const request = (headers = {}, host = "truebulkbill.com.au") =>
    new Request("https://" + host + "/api/agent/clinics?q=SecretLocation", {headers});
  const result = { total: 1, results: [{ name: "SecretClinic" }] };
  for (const headers of [{dnt:"1"},{"sec-gpc":"1"},{"x-directory-test":"1"},{"user-agent":"Googlebot"},{"purpose":"prefetch"}]) {
    countLookup(request(headers), "rest_post", result);
  }
  countLookup(request({}, "preview.example"), "rest_get", result);
  env.VERCEL_ENV = "preview";
  countLookup(request(), "mcp", result);
  env.VERCEL_ENV = "production";
  assert.equal(callbacks.length, 0);
  countLookup(request({"user-agent":"TrueBulkBill-Clinic-Search/1.1"}), "rest_post", result);
  countLookup(request(), "mcp", {total:0,alternatives:["SecretArea"]});
  countLookup(request({"user-agent":"ChatGPT-User"}), "rest_get", {total:0});
  assert.equal(calls.length, 0);
  await Promise.all(callbacks.map(fn => fn()));
  assert.deepEqual(calls.map(c => [c.event,c.properties.transport,c.properties.client_hint,c.properties.outcome]), [
    ["directory_lookup","rest_post","skill","matched"], ["directory_lookup","mcp","unknown","ambiguous"],
    ["directory_lookup","rest_get","chatgpt","empty"],
  ]);
  assert.doesNotMatch(JSON.stringify(calls), /Secret|session_id|user-agent|ChatGPT-User|clinicUrl/);
});
