// Use cents so a result never contains a floating-point rounding artefact.
function cents(value: string) {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(value.trim())) return null;
  return Math.round(Number(value) * 100);
}
export function quotedGap(fee: string, rebate: string) {
  const full = cents(fee);
  const back = cents(rebate);
  if (full === null || back === null || back > full) return null;
  return (full - back) / 100;
}
