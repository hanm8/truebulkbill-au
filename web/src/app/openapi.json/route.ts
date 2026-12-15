import { z } from "zod";
import { searchInput, description, site } from "@/lib/agent-search";

export const dynamic = "force-static";

const string = { type: "string" };
const strings = { type: "array", items: string };
const areaList = { type: "array", items: { ...strings, description: "Suburb, state, postcode" } };
const nullable = { type: ["string","null"] };
const response = {
  type: "object",
  required: ["citation", "total", "results", "reminders", "attribution"],
  properties: {
    citation: { type: "object", properties: {
      name: string, url: string, required: { type: "boolean" }, display: string, instruction: string,
    } },
    total: { type: "integer" }, resolvedLocation: nullable, alternatives: areaList, postcodeAreas: areaList,
    approximate: { type: "boolean" }, reminders: strings, attribution: string,
    results: { type: "array", items: { type: "object", properties: {
      name: string, address: string, suburb: string, state: string, postcode: string, category: string,
      distanceKm: { type: ["number","null"] }, billing: { type: "string", enum: ["general","conditional","review","private"] },
      label: string, conditions: { type: "array", items: { type: "object", properties: { kind: string, text: string } } },
      reminders: strings, day: nullable, acceptingNewPatients: { type: ["boolean","null"] },
      phone: nullable, bookingUrl: nullable, website: nullable, clinicUrl: string, sourceUrl: string,
      checkedAt: string, clinicConfirmed: { type: "boolean" }, confirmationExpiresAt: nullable,
    } } },
  },
};

export function GET() {
  return Response.json({
    openapi: "3.1.0",
    info: { title: "TrueBulkBill Australia", version: "1.0.0", description },
    servers: [{ url: site }],
    paths: { "/api/agent/clinics": { post: {
      operationId: "search_clinics", description, summary: "Find Australian clinics and check visit conditions",
      "x-openai-isConsequential": false,
      requestBody: { required: true, content: { "application/json": {
        schema: z.toJSONSchema(searchInput, { io: "input" }), example: { q: "Carnegie", state: "VIC", limit: 3 },
      } } },
      responses: {
        "200": { description: "Display citation, clinic links, conditions and reminders together.", content: { "application/json": { schema: response } } },
        "400": { description: "Invalid input or incompatible GP filters." },
        "413": { description: "Body too large." },
        "415": { description: "Send application/json." },
      },
    } } },
  });
}
