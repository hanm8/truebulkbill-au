import { canonicalClinicSlug, DATASET_STATS, getClinicBySlug, getClinicsForSuburb,
  hasClinicAddress, hasLocality, STATE_META, type ClinicWithDistance } from "./clinics";
import { detailVisitRules, visitRules } from "./gp-fees";
import { localizeBillingNote, localizeCategoryLabel, SITE_URL, withLocale, type Locale } from "./i18n";
import { directoryAttribution } from "./directory-attribution";

// Only format public fields from the same records and eligibility rules as the HTML views.
function plain(s: string) {
  return s.replace(/\s+/g, " ").trim().replace(/([\\*_[\]<>#|~\x60])/g, "\\$1");
}

function link(label: string, url?: string | null) {
  if (!url) return "";
  try {
    const u = new URL(url);
    if (!["https:", "http:"].includes(u.protocol) || u.username || u.password) return "";
    return "[" + plain(label) + "](<" + u.href + ">)";
  } catch { return ""; }
}

function listing(c: ClinicWithDistance, lang: Locale, detail: boolean) {
  const zh = lang === "zh";
  const url = SITE_URL + withLocale(lang, "/clinic/" + canonicalClinicSlug(c.slug));
  const rules = c.category === "gp"
    ? (detail ? detailVisitRules : visitRules)(c.gpEvidence).map(r => zh ? r.zh : r.en)
    : [localizeBillingNote(c, lang)];
  const actions = [link(zh ? "在线预约" : "Book online", c.bookingUrl),
    link(zh ? "诊所官网" : "Clinic website", c.website)];
  if (detail) {
    actions.push(link(zh ? "收费说明" : "Fee policy", c.gpEvidence?.feeUrl), link(c.sourceName, c.sourceUrl));
  }
  const distance = c.distanceKm == null ? "" : " · " + c.distanceKm.toFixed(1) + " km";
  return [
    (detail ? "# " : "### ") + link(c.name, url), "",
    plain(localizeCategoryLabel(c, lang)) + distance + " · " + plain(c.address), "",
    ...rules.map(text => "- " + plain(text)),
    c.phone ? "- " + (zh ? "电话 " : "Phone ") + plain(c.phone) : "",
    "", actions.filter(Boolean).join(" · "),
    detail ? (zh ? "最近同步 " : "Last synced ") + plain(c.verifiedAt) : "",
    detail && c.gpEvidence?.feeUrl && c.gpEvidence.checkedAt ?
      (zh ? "收费网页核对 " : "Fee page checked ") + plain(c.gpEvidence.checkedAt) : "",
  ].join("\n").trim();
}

export function directoryMarkdown(parts: string[]) {
  const lang = parts[0] === "zh" ? "zh" : "en";
  const zh = lang === "zh";
  const path = parts.slice(zh ? 1 : 0);
  if (path.length !== 2 || !/^[a-z]+$/.test(path[0]) || !/^[a-z0-9-]+\.md$/.test(path[1])) return null;
  const [section, file] = path;
  const slug = file.slice(0, -3);
  const url = (s: string) => SITE_URL + withLocale(lang, s);
  let source: string;
  const text: string[] = [];
  if (section === "clinic") {
    const c = getClinicBySlug(slug);
    if (!c || !hasClinicAddress(c)) return null;
    source = url("/clinic/" + canonicalClinicSlug(c.slug));
    text.push(listing(c, lang, true));
  } else {
    if (!Object.hasOwn(STATE_META, section)) return null;
    const { suburb, exact, nearby } = getClinicsForSuburb(section, slug);
    if (!suburb || !hasLocality(suburb) || !(exact.length || nearby.length)) return null;
    source = url("/" + section + "/" + slug);
    text.push("# " + plain(suburb.suburb + " " + suburb.state + " " + suburb.postcode),
      (zh ? "更新于 " : "Updated ") + DATASET_STATS.dataDate,
      "## " + (zh ? "本区诊所" : "In this suburb") + " (" + exact.length + ")");
    for (const c of exact) text.push(listing(c, lang, false));
    if (nearby.length) text.push("## " + (zh ? "周边 10 公里内的诊所" : "Nearby clinics within 10 km"));
    for (const c of nearby) text.push(listing(c, lang, false));
  }
  text.push(link(zh ? "在 TrueBulkBill 自定义搜索" : "Customise your search on TrueBulkBill",url("/")),
    directoryAttribution);
  return { source, body: text.join("\n\n") + "\n" };
}
