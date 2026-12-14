import { BackButton } from "@/components/ui/BackButton";

export function PageHeader({
  title,
  description,
  action,
  backHref,
  backLabel,
  search,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  /** When set, a <BackButton> is rendered above the title, pointing at this path. */
  backHref?: string;
  backLabel?: string;
  /** Optional search/filter control rendered below the title row (e.g. <SearchInput>). */
  search?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3">
      {backHref && <BackButton href={backHref} label={backLabel} className="-ml-1.5 self-start" />}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl tracking-wide text-text-primary">{title}</h1>
          {description && <p className="mt-1 text-sm text-text-muted">{description}</p>}
        </div>
        {action}
      </div>
      {search && <div className="max-w-sm">{search}</div>}
    </div>
  );
}
