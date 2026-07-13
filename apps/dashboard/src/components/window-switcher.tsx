"use client";

const OPTIONS = ["1h", "24h", "7d", "30d"] as const;
export type WindowKey = (typeof OPTIONS)[number];

export function WindowSwitcher({ value, onChange }: { value: WindowKey; onChange: (w: WindowKey) => void }) {
  return (
    <div className="inline-flex items-center gap-0.5 rounded-lg bg-card p-0.5">
      {OPTIONS.map((opt) => (
        <button
          className={`cursor-pointer rounded-md px-2.5 py-1 font-inter font-medium text-[12px] transition-colors duration-100 ${
            opt === value
              ? "bg-surface text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
              : "text-label hover:text-foreground"
          }`}
          key={opt}
          onClick={() => onChange(opt)}
          type="button"
        >
          {opt}
        </button>
      ))}
    </div>
  );
}
