import { hasClinicAddress, type Clinic } from "./clinics";
import { currentGP } from "./gp-fees";

function webLink(value?: string | null) {
  if (!value) return false;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

// This determines sitemap promotion only. A useful detail page can still
// be found and indexed through the directory even if it is not promoted.
export function promoteClinic(clinic: Clinic, now = Date.now()) {
  if (clinic.category !== "gp" || !clinic.name.trim() || !hasClinicAddress(clinic)) return false;
  if (!clinic.phone?.trim() && !webLink(clinic.bookingUrl)) return false;
  const evidence = currentGP(clinic, now).gpEvidence;
  if (!evidence) return false;
  if (evidence.confirmation) return true; // currentGP removes expired confirmations.
  const checkedAt = Date.parse(evidence.checkedAt ?? "");
  if (!Number.isFinite(checkedAt) || checkedAt > now || !webLink(evidence.feeUrl)) return false;
  return (evidence.state === "consistent" && evidence.government) ||
    (evidence.state === "conditional" && !!evidence.policy?.en?.trim() && !!evidence.policy?.zh?.trim());
}

export const omitFromIndex = { index: false, follow: true } as const;
