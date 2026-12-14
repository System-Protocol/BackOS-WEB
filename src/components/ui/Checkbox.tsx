"use client";

import { InputHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils/cn";

interface CheckboxProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  description?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, label, description, id, ...props }, ref) => {
    const checkId = id ?? props.name;
    return (
      <label htmlFor={checkId} className="flex items-start gap-2.5 cursor-pointer select-none">
        <input
          ref={ref}
          id={checkId}
          type="checkbox"
          className={cn("mt-0.5 h-4 w-4 shrink-0 rounded border-border-default bg-surface accent-accent cursor-pointer", className)}
          {...props}
        />
        <span className="flex flex-col">
          <span className="text-sm text-text-primary">{label}</span>
          {description && <span className="text-xs text-text-muted">{description}</span>}
        </span>
      </label>
    );
  },
);
Checkbox.displayName = "Checkbox";
