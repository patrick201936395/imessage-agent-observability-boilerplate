import IndividualIcon from "./icons/individual-icon";

// Deterministic pastel hue from a handle (djb2) — stable identity color.
// Identity color is one of Pho's sanctioned chromatic uses (like accents).
function hue(seed: string): number {
  let h = 5381;
  for (let i = 0; i < seed.length; i++) h = (h * 33) ^ seed.charCodeAt(i);
  return (h >>> 0) % 360;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({ name, seed, size = 36 }: { name?: string | null; seed: string; size?: number }) {
  const label = name?.trim() ? initials(name) : "";
  const h = hue(seed);
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-medium text-pho-primary/70 border border-pho-secondary"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.34,
        // light-dark() per stop: same hue both palettes, pastel in light,
        // deep tint in dark. Resolves against pho's data-mode color-scheme.
        background: `linear-gradient(135deg, light-dark(hsl(${h} 60% 92%), hsl(${h} 40% 26%)), light-dark(hsl(${(h + 40) % 360} 55% 86%), hsl(${(h + 40) % 360} 35% 20%)))`,
      }}
    >
      {label || (
        <IndividualIcon className="text-pho-primary/40" style={{ width: size * 0.5, height: size * 0.5 }} />
      )}
    </span>
  );
}
