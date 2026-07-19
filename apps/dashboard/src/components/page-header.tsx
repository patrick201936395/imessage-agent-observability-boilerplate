import type { ReactNode } from "react";

/** Shared page-top chrome: PolySans display title + optional eyebrow/description/action.
 *  The product identity ("agent / observability") lives in the nav rail, not
 *  here — pass an eyebrow only for page-specific context. */
export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="pb-9">
      {/* Azeret Mono, normal case — Pho bans all-caps small text. */}
      {eyebrow ? <p className="mb-2 font-mono text-pho-tertiary text-xs">{eyebrow}</p> : null}
      {action ? (
        <div className="flex items-baseline justify-between gap-6">
          <h1 className="display-ss02 min-w-0 font-semibold text-display-xs text-pho-primary">{title}</h1>
          <div className="shrink-0">{action}</div>
        </div>
      ) : (
        <h1 className="display-ss02 font-semibold text-display-xs text-pho-primary">{title}</h1>
      )}
      {description ? <p className="mt-2 max-w-160 text-pho-tertiary text-sm">{description}</p> : null}
    </header>
  );
}
