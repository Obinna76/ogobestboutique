/**
 * Short form for large counts: 999 → "999", 1000 → "1k", 1100 → "1.1k",
 * 1_000_000 → "1M". Rounds down so 1999 shows "1.9k", not "2k".
 */
export function formatCompactCount(value: number): string {
  if (!Number.isFinite(value) || value < 1000) return String(Math.max(0, Math.floor(value || 0)));

  const trim = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

  if (value < 1_000_000) {
    return `${trim(Math.floor(value / 100) / 10)}k`;
  }
  return `${trim(Math.floor(value / 100_000) / 10)}M`;
}
