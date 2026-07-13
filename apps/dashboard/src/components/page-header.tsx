import type { ReactNode } from "react";

/** Shared page-top chrome: eyebrow + title + optional description/action. */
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
      <p className="font-inter font-medium text-2xs text-label uppercase tracking-[0.18em]">{eyebrow}</p>
      {action ? (
        <div className="mt-2 flex items-baseline justify-between gap-6">
          <h1 className="min-w-0 font-aspekta font-medium text-2xl text-foreground tracking-[-0.015em]">
            {title}
          </h1>
          <div className="shrink-0">{action}</div>
        </div>
      ) : (
        <h1 className="mt-2 font-aspekta font-medium text-2xl text-foreground tracking-[-0.015em]">{title}</h1>
      )}
      {description ? (
        <p className="mt-2 max-w-160 font-inter text-[13px] text-label leading-[1.55]">{description}</p>
      ) : null}
    </header>
  );
}
