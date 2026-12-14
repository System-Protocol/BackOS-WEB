"use client";

import { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * A consistent search input, meant to be dropped at the top of any list/table view across the
 * product (users, roles, platforms, audit log, conversations, entity records, ...). Filtering
 * itself stays local to each page - this component only owns the input's appearance and the
 * "clear" affordance, so each list can decide whether to filter client-side or pass the term to
 * an API call.
 */
export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
  className,
  ...props
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "placeholder">) {
  return (
    <div className={cn("relative", className)}>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
      >
        ⌕
      </span>
      <input
        {...props}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-md border border-border-default bg-surface pl-9 pr-9 text-sm text-text-primary placeholder:text-text-muted outline-none transition-colors focus:border-accent"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-text-muted hover:text-text-primary"
        >
          ✕
        </button>
      )}
    </div>
  );
}
