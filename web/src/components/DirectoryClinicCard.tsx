import { connection } from "next/server";
import { ClinicCard } from "./ClinicCard";

// Keep ordinary index pages static. A page with a time-limited practice
// endorsement must not serve a permanently cached version of that badge.
export async function DirectoryClinicCard(props: Parameters<typeof ClinicCard>[0]) {
  if (props.clinic.gpEvidence?.confirmation) await connection();
  return <ClinicCard {...props} />;
}
