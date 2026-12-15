/* The report runs from disk as well as over localhost. */
function official(row, now) {
  const c = row.confirmation;
  if (!row.visible || !c || !["all", "conditional", "private"].includes(c.billing)) return false;
  const submitted = Date.parse(c.confirmedAt),
    approved = Date.parse(c.reviewedAt),
    expires = Date.parse(c.expiresAt);
  return submitted <= approved && approved <= now && now < expires && expires - submitted <= 90 * 86400000;
}

function decorate(row, now = Date.now()) {
  const approved = official(row, now);
  const outdated = !!row.checked && now - Date.parse(row.checked) >= 45 * 86400000;
  const status = approved ? row.confirmation.billing : outdated ? "review" : row.match;
  const billing = ["all", "government_only", "consistent", "clinic_only"].includes(status) ? "general" : status;
  return {
    ...row,
    approved,
    outdated,
    status,
    billing,
    terms: [row.name, row.area, row.pc, row.address]
      .join(" ")
      .toLowerCase()
      .replace(/[\s,.-]+/g, " "),
  };
}
function subset(rows, filters) {
  const words = (filters.q || "")
    .toLowerCase()
    .split(/[\s,.-]+/)
    .filter(Boolean);
  return rows.filter((r) => {
    if (!words.every((word) => r.terms.includes(word))) return false;
    if (filters.billing && r.billing !== filters.billing) return false;
    switch (filters.source) {
      case "government":
        if (!r.gov) return false;
        break;
      case "matched":
        if (r.match !== "consistent" || !r.gov || !r.fee || r.outdated || (r.approved && r.status !== "all"))
          return false;
        break;
      case "site":
        if (!r.fee) return false;
        break;
      case "manual":
        if (!r.manual) return false;
        break;
      case "official":
        if (!r.approved) return false;
        break;
      case "booking":
        if (!r.booking) return false;
        break;
    }
    switch (filters.work) {
      case "missing":
        if (r.web) return false;
        break;
      case "failed":
        if (r.fetch === "read" || r.fetch === "no_site") return false;
        break;
      case "read":
        if (r.fetch !== "read") return false;
        break;
      case "duplicate":
        if (!r.duplicate) return false;
        break;
      case "amount":
        if (r.price == null) return false;
        break;
      case "recheck":
        if (r.match !== "review" && !r.outdated) return false;
        break;
      case "stale":
        if (!r.outdated) return false;
        break;
    }
    return true;
  });
}
function scopeRows(rows, scope) {
  if (scope === "extra") return rows.filter((r) => r.extra);
  if (scope === "listed") return rows.filter((r) => r.visible);
  if (scope === "unlisted") return rows.filter((r) => !r.visible);
  if (scope === "official") return rows.filter((r) => r.approved);
  return rows;
}
function quoteCsv(value) {
  const text = String(value ?? "");
  const clean = /^\s*[=+@-]/.test(text) ? "'" + text : text;
  return '"' + clean.replaceAll('"', '""') + '"';
}
if (typeof module !== "undefined") module.exports = { decorate, subset, scopeRows, quoteCsv };
