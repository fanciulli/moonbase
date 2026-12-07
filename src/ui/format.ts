/** Formats a number for the UI, with thousands separators (e.g. "1,000"). */
export function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}
