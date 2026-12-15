#!/usr/bin/env node
// Run in the operator environment only. Never distribute a raw token as a query parameter.
import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { makeInvite, privateStore, approvedSnapshot, blankPolicy } from "../src/lib/practice-reviews.mjs";

const {
  values: options,
  positionals: [cmd, id],
} = parseArgs({
  allowPositionals: true,
  options: {
    stage: { type: "string", default: "development" },
    origin: { type: "string" },
    output: { type: "string" },
    "verified-contact": { type: "boolean" },
    "identity-checked": { type: "boolean" },
    summary: { type: "string" },
    "summary-zh": { type: "string" },
  },
});
const data = new URL("../src/data/", import.meta.url);
const load = async (name) => JSON.parse(await readFile(new URL(name + ".json", data), "utf8"));

async function main() {
  const store = privateStore(options.stage);
  if (cmd === "invite") {
    const rows = (await load("gp-fees")).practices;
    const row = rows.find((c) => c.key === id || c.slug === id);
    if (!row?.name || !row.address || !row.key) throw new Error("Unknown practice");
    if (!options["verified-contact"])
      throw new Error("Verify the clinic contact against an independent practice source first");
    const origin = new URL(
      options.origin || (options.stage === "production" ? "https://truebulkbill.com.au" : "http://localhost:3000"),
    );
    if (
      (options.stage === "production" && origin.origin !== "https://truebulkbill.com.au") ||
      (options.stage === "development" && !["localhost", "127.0.0.1"].includes(origin.hostname)) ||
      (options.stage === "preview" &&
        (origin.protocol !== "https:" ||
          !origin.hostname.startsWith("truebulkbill-au-") ||
          !origin.hostname.endsWith(".vercel.app")))
    )
      throw new Error("Origin must match target");
    const target = options.output;
    const repo = fileURLToPath(new URL("../../", import.meta.url));
    if (!target || !isAbsolute(target) || !relative(repo, resolve(target)).startsWith("../"))
      throw new Error("Use --output <new private file outside repository>");
    const previous = (await load("practice-confirmations"))[row.key];
    let policy = { ...blankPolicy, ...row.prefill };
    const fresh = previous && Date.parse(previous.expiresAt) > Date.now();
    if (fresh) {
      policy = Object.fromEntries(Object.keys(blankPolicy).map((k) => [k, previous[k] ?? blankPolicy[k]]));
      policy.note = previous.summary || "";
    }
    const invite = makeInvite(
      row,
      policy,
      fresh ? new Date(previous.confirmedAt).toLocaleDateString("en-AU", { timeZone: "Australia/Melbourne" }) : null,
    );
    // A file collision must never erase a working invitation.
    await writeFile(target, origin.origin + "/practice#token=" + invite.token + "\n", { flag: "wx", mode: 0o600 });
    if (!(await store.save(invite.id, invite.record))) throw new Error("Invitation not issued");
    console.log("Invitation saved for", row.name, "valid until", invite.record.expiresAt, "review ID", invite.id);
    return;
  }
  if (cmd === "pending" || cmd === "export") {
    const records = [];
    for (const key of await store.ids()) {
      const entry = await store.read(key);
      if (!entry) throw new Error("Review unavailable, retry before exporting");
      const r = entry.record;
      if (cmd === "pending" && r.state === "pending")
        console.log(JSON.stringify({ id: key, clinic: r.clinic.name, submitted: r.submittedAt }));
      if (cmd === "export") records.push(r);
    }
    if (cmd === "export") {
      if (options.stage !== "production") throw new Error("Use the production store to export");
      const next = approvedSnapshot(records);
      const prior = await load("practice-confirmations");
      if (
        Object.keys(prior).some((k) => !records.some((r) => r.key === k && ["approved", "withdrawn"].includes(r.state)))
      )
        throw new Error("Incomplete approval history");
      await writeFile(new URL("practice-confirmations.json", data), JSON.stringify(next, null, 2) + "\n");
      console.log(Object.keys(next).length, "approved confirmations. Review the diff before release.");
    }
    return;
  }
  if (!["show", "approve", "reject", "revoke", "withdraw"].includes(cmd) || !id)
    throw new Error("Choose invite, pending, show, approve, reject, revoke, withdraw or export");
  const entry = await store.read(id);
  if (!entry) throw new Error("Unknown review");
  const { record: r, version } = entry;
  if (cmd === "show") {
    console.log(JSON.stringify(r, null, 2));
    return;
  }
  if (r.state !== { approve: "pending", reject: "pending", revoke: "invited", withdraw: "approved" }[cmd])
    throw new Error("Review is not in the expected state");
  if (cmd === "approve") {
    if (
      !options["identity-checked"] ||
      !r.attested ||
      r.policy.billing === "unknown" ||
      Date.parse(r.submittedAt) < Date.now() - 90 * 86400000
    )
      throw new Error("Check identity, authority, fee policy and freshness before approval");
    const summary = options.summary?.trim() || "";
    if ((r.policy.billing === "conditional" && !summary) || summary.length > 240 || /[<>\n\r]/.test(summary))
      throw new Error("Check the public summary");
    const summaryZh = options["summary-zh"]?.trim() || "";
    if (summaryZh.length > 240 || /[<>\n\r]/.test(summaryZh)) throw new Error("Check the Chinese public summary");
    r.summaryZh = summaryZh;
    r.summary = summary;
    r.identityChecked = true;
  }
  r.reviewedAt = new Date().toISOString();
  r.state = { approve: "approved", reject: "rejected", revoke: "revoked", withdraw: "withdrawn" }[cmd];
  if (!(await store.save(id, r, version))) throw new Error("Another operator changed this review");
  console.log(r.clinic.name, r.state);
}
main().catch((e) => {
  console.error(
    e.name === "Error"
      ? e.message.replace(/vercel_blob_\S+/g, "[redacted]")
      : "Review operation failed, check the private store and scope.",
  );
  process.exitCode = 1;
});
