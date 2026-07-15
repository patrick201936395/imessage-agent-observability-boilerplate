import type { ReactNode } from "react";

/** Shared page-top chrome: mono eyebrow + PolySans display title + optional description/action. */
export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="pb-9">
      {/* Azeret Mono, normal case — Pho bans all-caps small text. */}
      <p className="font-mono text-pho-tertiary text-xs">{eyebrow}</p>
      {action ? (
        <div className="mt-2 flex items-baseline justify-between gap-6">
          <h1 className="display-ss02 min-w-0 font-semibold text-display-xs text-pho-primary">{title}</h1>
          <div className="shrink-0">{action}</div>
        </div>
      ) : (
        <h1 className="display-ss02 mt-2 font-semibold text-display-xs text-pho-primary">{title}</h1>
      )}
      {description ? <p className="mt-2 max-w-160 text-pho-tertiary text-sm">{description}</p> : null}
    </header>
  );
}
