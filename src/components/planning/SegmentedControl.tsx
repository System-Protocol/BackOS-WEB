"use client";

import { cn } from "@/lib/utils/cn";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  /** Optional small count shown after the label. */
  count?: number;
}

/**
 * A compact single-choice switch (view mode, calendar scale, status…). Quiet by design: the
 * selected segment is raised instead of being filled with the accent colour.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn("inline-flex items-center gap-0.5 rounded-md border border-border-subtle bg-background p-0.5", className)}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded px-3 text-sm transition-colors",
              selected
                ? "bg-surface-raised text-text-primary shadow-sm ring-1 ring-border-default"
                : "text-text-muted hover:text-text-primary",
            )}
          >
            {option.label}
            {option.count !== undefined && <span className="text-xs text-text-muted">{option.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
