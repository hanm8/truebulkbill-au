import test from "node:test";
import assert from "node:assert/strict";
import { validUrl, robotsAllowed, classifyPolicy, evaluateEvidence, readEvidence } from "./hotdoc.mjs";

const url = "https://www.hotdoc.com.au/medical-centres/example-VIC-3128/example/doctors";
const row = {
  key: "x",
  name: "Example Medical Centre",
  postcode: "3128",
  address: "12 Main Street, Box Hill VIC 3128",
  phone: "03 9123 4567",
  hotdocUrl: url,
};
const evidence = {
  heading: row.name,
  address: row.address,
  phone: row.phone,
  policy: "We bulk bill children under 16 only.",
};

test("strict URL allowlist", () => {
  assert.equal(validUrl(url), true);
  for (const bad of [
    url + "?x=1",
    url + "#x",
    url.replace("www.hotdoc", "evil.hotdoc"),
    url.replace("https:", "http:"),
    url.replace("VIC", "NSW"),
    url + "/",
    url.replace("/doctors", "/bookings"),
  ])
    assert.equal(validUrl(bad), false, bad);
});
test("robots wildcard, precedence and ties", () => {
  const rules =
    "User-agent: *\nDisallow: /private\nDisallow: /medical-centres/*/doctors\nAllow: /medical-centres/example/\n";
  assert.equal(robotsAllowed(rules, "/medical-centres/a/doctors"), false);
  assert.equal(robotsAllowed(rules, "/public"), true);
  assert.equal(robotsAllowed("User-agent: *\nDisallow: /x\nAllow: /x", "/x"), true);
  assert.equal(robotsAllowed("User-agent: *\nAllow: /\nUser-agent: Mozilla\nDisallow: /x", "/x"), false);
});
test("conservative billing classification", () => {
  assert.equal(classifyPolicy("We bulk bill all patients."), "all");
  assert.equal(classifyPolicy("We bulk bill children under 16 only."), "conditional");
  assert.equal(classifyPolicy("Private billing applies."), "private");
  assert.equal(classifyPolicy("We do not bulk bill."), "unknown");
  assert.equal(
    classifyPolicy("We bulk bill all eligible Medicare card holders. Private fees apply to non-Medicare card holders."),
    "all",
  );
  assert.equal(classifyPolicy("Dr Example bulk bills all patients."), "unknown");
  assert.equal(classifyPolicy("Select eligible services bulk billed for all patients."), "conditional");
  assert.equal(classifyPolicy("Vaccines are bulk billed for all patients."), "unknown");
  assert.equal(classifyPolicy("Call us for appointments."), "unknown");
});
test("identity needs name, postcode and street or phone", () => {
  assert.deepEqual(evaluateEvidence(row, evidence), { status: "ok", billing: "conditional" });
  assert.equal(evaluateEvidence(row, { ...evidence, heading: "Other Clinic" }).status, "identity_mismatch");
  assert.equal(evaluateEvidence(row, { ...evidence, address: "12 Main Street VIC 3000" }).status, "identity_mismatch");
  assert.equal(
    evaluateEvidence(row, { ...evidence, address: "99 Other Road VIC 3128", phone: "" }).status,
    "identity_mismatch",
  );
  assert.equal(evaluateEvidence(row, { ...evidence, policy: "" }).status, "no_policy");
});

test("local rendered DOM ignores doctor biographies", { skip: !process.env.PLAYWRIGHT_MODULE }, async () => {
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE);
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : {}),
  });
  try {
    const page = await browser.newPage();
    await page.setContent(
      '<h1>Example Medical Centre</h1><address>12 Main Street, Box Hill VIC 3128</address><a href="tel:0391234567">03 9123 4567</a><h2>Our Doctors</h2><h3>Billing Policy</h3><p>We bulk bill all patients.</p>',
    );
    assert.equal((await readEvidence(page)).policy, "");
    await page.setContent(
      '<h1>Example Medical Centre</h1><address>12 Main Street, Box Hill VIC 3128</address><a href="tel:0391234567">03 9123 4567</a><h2>Billing Policy</h2><p>We bulk bill children under 16 only.</p><h2>Our Doctors</h2>',
    );
    assert.equal(evaluateEvidence(row, await readEvidence(page)).billing, "conditional");
    await page.setContent(
      '<h1>Example Medical Centre</h1><address>12 Main Street, Box Hill VIC 3128</address><h2>Doctors</h2><article><h2>Billing Policy</h2><p>We bulk bill all patients.</p></article><div id="practice"></div><script>document.getElementById("practice").innerHTML = "<h2>Billing Policy</h2><p>We bulk bill all patients.</p><p>Weekends are privately billed.</p>"</script>',
    );
    assert.equal(evaluateEvidence(row, await readEvidence(page)).billing, "conditional");
  } finally {
    await browser.close();
  }
});
