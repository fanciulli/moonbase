/** Formats a number for the UI, with thousands separators (e.g. "1,000"). */
export function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

/** Power for the UI, in kW (e.g. "1,000 kW"). */
export function formatPower(kw: number): string {
  return `${formatNumber(kw)} kW`;
}
