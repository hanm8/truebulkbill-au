// Run from web with node --test tests/metrics.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
const browserUA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
function compile(path, env) {
  if (path.endsWith("/track.ts")) env.require = () => compile("src/lib/measurement.ts", {});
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
    require: name => name === "isbot" ? require(name) : schema,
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
          "user-agent": browserUA,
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
  await post({}, { origin: "null" });
  await post({}, { "user-agent": "Googlebot" });
  assert.equal(calls.length, 1);
  assert(!JSON.stringify(calls).includes("secret"));
  assert.equal(calls[0].properties.action, "call");
  assert.equal(calls[0].properties.$geoip_disable, true);
  assert.equal(calls[0].properties.$process_person_profile, false);
  assert.equal(calls[0].properties.attribution_version,"legacy");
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
      require: name => name === "isbot" ? require(name) : schema,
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
          "user-agent": browserUA,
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

function visitor({ search = "", referrer = "", ua = browserUA, webdriver = false, storage = new Map(), reload = false } = {}) {
  const sent = [];
  const location = { hostname: "truebulkbill.com.au", pathname: "/", search };
  const storageAPI = {
    getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k),
  };
  const requests = [];
  const { track, checkDelivery } = compile("src/lib/track.ts", {
    navigator: { userAgent: ua, webdriver }, location, innerWidth: 390,
    document: { referrer, removeEventListener() {} },
    window: { clearTimeout() {}, removeEventListener() {}, sessionStorage: storageAPI,
      performance: { getEntriesByType: () => [{ type: reload ? "reload" : "navigate" }] } },
    fetch: async (url, opts) => {
      requests.push({url, opts});
      sent.push(JSON.parse(opts.body));
      return new Response(null, { status: 204, headers: {"X-Directory-Delivered":"1"} });
    },
  });
  track("$pageview");
  return { sent, track, location, requests, checkDelivery };
}

test("campaigns, web and app referrals resolve without exposing raw strings", () => {
  for (const [args, source, method] of [
    [{referrer: "https://old.reddit.com/r/private"}, "reddit", "referrer"],
    [{referrer: "https://out.reddit.com/?private"}, "reddit", "referrer"],
    [{referrer: "https://redd.it/private"}, "reddit", "referrer"],
    [{referrer: "https://www.google.com.au/search?q=private"}, "google", "referrer"],
    [{referrer: "https://www.google.com/"}, "google", "referrer"],
    [{referrer: "android-app://com.google.android.googlequicksearchbox/"}, "google", "referrer"],
    [{referrer: "https://google.com.invalid/"}, "other", "referrer"],
    [{referrer: "https://notreddit.com/"}, "other", "referrer"],
    [{referrer: "https://mail.google.com/"}, "other", "referrer"],
    [{search:"?utm_source=REDDIT&utm_medium=social&utm_campaign=private",referrer:"https://google.com/"}, "reddit", "utm"],
    [{search:"?utm_source=google&utm_medium=private"}, "google", "utm"],
    [{search:"?gclid=private"}, "google", "ad_click"],
    [{search:"?utm_source=private"}, "other", "utm"],
    [{ua:browserUA+" Reddit/Version 1.0"}, "reddit", "app"],
    [{ua:browserUA+" GSA/1"}, "google", "app"],
    [{}, "direct", "missing"],
  ]) {
    const { sent, track } = visitor(args);
    track("search_submitted");
    track("clinic_action_clicked",{action:"call"});
    assert.equal(sent.length,3);
    for(const event of sent) {
      assert.equal(event.source, source);
      assert.equal(event.attribution, method);
      assert.equal(event.sid, sent[0].sid);
    }
    assert.doesNotMatch(JSON.stringify(sent), /private|Mozilla|gclid|search\?/);
  }
});

test("tab session keeps first touch across internal loads, rotates on expiry and new referral", () => {
  const storage = new Map();
  const first = visitor({ storage, search:"?utm_source=reddit&utm_medium=social" }).sent[0];
  const referrer = "https://truebulkbill.com.au/clinic/private";
  const next = visitor({storage,referrer}).sent[0];
  assert.equal(first.sid,next.sid);
  assert.equal(next.source,"reddit");
  assert.equal(next.medium,"social");
  assert.equal(visitor({ storage, reload:true }).sent[0].sid,first.sid);
  assert.doesNotMatch(JSON.stringify([...storage]),/private|clinic|utm_source/);
  const prev = JSON.parse(storage.get("tbb.visit.v2"));
  storage.set("tbb.visit.v2", JSON.stringify({...prev,touched:Date.now()-1800001}));
  assert.notEqual(visitor({storage,referrer}).sent[0].sid,first.sid);
  assert.equal(visitor({storage,referrer:"https://www.google.com.au/"}).sent[0].source,"google");
});

test("test mode follows navigation, direct visitors are retained, automated browsers excluded", () => {
  const storage = new Map();
  assert.equal(visitor({storage,search:"?test=1"}).sent.length,0);
  assert.equal(visitor({storage}).sent.length,0);
  assert.equal(visitor({storage,search:"?qa=0"}).sent.length,0);
  assert.equal(visitor({storage}).sent.length,1);
  for(const args of [{webdriver:true},{ua:"Googlebot/2.1"},{ua:"bingbot"},{ua:"HeadlessChrome"},{ua:"Chrome-Lighthouse"}])
    assert.equal(visitor(args).sent.length,0);
});

test("server filters automated and preview traffic and only sends broad PostHog attribution", async () => {
  const calls = [], env = {POSTHOG_PROJECT_TOKEN:"test",VERCEL_ENV:"production"};
  const schema = compile("src/lib/measurement.ts",{});
  const {POST} = compile("src/app/api/metrics/route.ts",{
    require: name => name === "isbot" ? require(name) : schema, process:{env},
    fetch: async (_,opts) => {calls.push(...JSON.parse(opts.body).batch);return {ok:true};},
  });
  const origin = "https://truebulkbill.com.au";
  async function post(args,headers={}) {
    const body=JSON.stringify(visitor(args).sent[0]);
    return POST(new Request(origin+"/api/metrics",{method:"POST",body,headers:{
      origin,"content-length":String(body.length),"content-type":"application/json","user-agent":browserUA,...headers
    }}));
  }
  for (const ua of ["", "curl/8", "Googlebot/2.1", "python-requests/2.31", "facebookexternalhit/1.1", "HeadlessChrome"])
    await post({},{"user-agent":ua});
  await post({},{"sec-purpose":"prefetch;prerender"});
  env.VERCEL_ENV="preview";
  await post({});
  assert.equal(calls.length,0);
  env.VERCEL_ENV="production";
  await post({referrer:"https://www.google.com.au/search?q=private"});
  await post({search:"?utm_source=reddit&utm_medium=social&utm_campaign=private"});
  await post({});
  await post({search:"?gclid=private"});
  assert.equal(calls.length,4);
  const [google,reddit,direct,paid]=calls.map(c=>c.properties);
  assert.equal(google.attribution_version,"v2");
  assert.equal(google.$referring_domain,"google.com");
  assert.equal(google.$referrer,"https://google.com/");
  assert.equal(google.utm_source,undefined);
  assert.equal(reddit.utm_source,"reddit");
  assert.equal(reddit.utm_medium,"social");
  assert.equal(reddit.$referring_domain,"reddit.com");
  assert.equal(direct.$referring_domain,"$direct");
  assert.equal(paid.utm_medium,"cpc");
  assert.doesNotMatch(JSON.stringify(calls), /private|Mozilla|gclid/);
});

test("same-origin clearance and origin-only referrer for production and isolated QA", async () => {
  const live = visitor();
  assert.equal(await live.checkDelivery(), "Disabled");
  const qa = visitor({search:"?test=delivery"});
  assert.equal(qa.requests.length, 0);
  assert.equal(await qa.checkDelivery(), "QA delivered");
  for (const run of [live, qa]) {
    assert.equal(run.requests.length, 1);
    const {url, opts} = run.requests[0];
    assert.equal(url, "/api/metrics");
    assert.equal(opts.mode, "same-origin");
    assert.equal(opts.credentials, "same-origin");
    assert.equal(opts.referrerPolicy, "origin");
    assert.equal(opts.redirect, "error");
    assert.equal(opts.headers["X-Directory-Test"], run === qa ? "1" : undefined);
  }
  assert.deepEqual(Object.keys(qa.sent[0]).sort(), ["event","page","sid"]);
});
