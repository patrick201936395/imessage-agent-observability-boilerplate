// Formatting helpers shared across the observability surfaces.

export function formatHandle(raw: string): string {
  const m = raw.match(/^\+1(\d{3})(\d{3})(\d{4})$/);
  if (m) return `+1 (${m[1]}) ${m[2]}-${m[3]}`;
  return raw; // emails, chat ids, non-US numbers pass through
}

export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "now";
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** Reduce two counts to a clean "a : b" ratio. */
export function ratio(a: number, b: number): string {
  if (a === 0 && b === 0) return "0 : 0";
  if (b === 0) return `${a} : 0`;
  if (a === 0) return `0 : ${b}`;
  const g = gcd(a, b);
  return `${a / g} : ${b / g}`;
}

function gcd(a: number, b: number): number {
  while (b) [a, b] = [b, a % b];
  return a || 1;
}
