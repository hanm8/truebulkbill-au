import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface GapCheckIn {
  id: string;
  clinicId: string;
  clinicSlug: string;
  outcome: "bulk_billed_0" | "gap_fee_charged";
  gapFeeAud: number;
  patientType: "standard_adult" | "concession_pension" | "child_under_16";
  speaksMandarinOrCantonese: boolean;
  note: string;
  createdAt: string;
}

const CHECKINS_FILE = process.env.VERCEL
  ? path.join(os.tmpdir(), "truebulkbill-checkins.json")
  : path.join(process.cwd(), "..", "data", "checkins.json");

let memoryFallback: GapCheckIn[] = [];

function ensureStore(): GapCheckIn[] {
  try {
    if (!fs.existsSync(CHECKINS_FILE)) {
      fs.mkdirSync(path.dirname(CHECKINS_FILE), { recursive: true });
      fs.writeFileSync(CHECKINS_FILE, "[]", "utf8");
      return [...memoryFallback];
    }
    const raw = fs.readFileSync(CHECKINS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      memoryFallback = parsed;
      return parsed;
    }
    return [...memoryFallback];
  } catch {
    return [...memoryFallback];
  }
}

export function getCheckInsForClinic(clinicId: string): GapCheckIn[] {
  const all = ensureStore();
  return all
    .filter((item) => item.clinicId === clinicId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getRecentCheckIns(limit = 20): GapCheckIn[] {
  const all = ensureStore();
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}

export function addCheckIn(entry: Omit<GapCheckIn, "id" | "createdAt">): GapCheckIn {
  const all = ensureStore();
  const created: GapCheckIn = {
    ...entry,
    id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  all.unshift(created);
  const trimmed = all.slice(0, 5000);
  memoryFallback = trimmed;
  try {
    fs.mkdirSync(path.dirname(CHECKINS_FILE), { recursive: true });
    fs.writeFileSync(CHECKINS_FILE, JSON.stringify(trimmed, null, 2), "utf8");
  } catch {
    // Ephemeral fallback stays in memory if filesystem is read-only
  }
  return created;
}
