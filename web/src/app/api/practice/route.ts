import { handlePractice } from "@/lib/practice-reviews.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return handlePractice(request);
}

export function POST(request: Request) {
  return handlePractice(request);
}
