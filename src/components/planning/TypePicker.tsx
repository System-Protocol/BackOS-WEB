"use client";

import type { PlanningItemType } from "@/types";
import { PLANNING_ITEM_TYPE_LABEL } from "@/lib/utils/planning-labels";
import { PLANNING_TYPE_META } from "@/lib/utils/planning-theme";
import { cn } from "@/lib/utils/cn";

const ORDER: PlanningItemType[] = ["EVENT", "MEETING", "TASK", "MILESTONE", "NOTE", "SHIFT", "ON_CALL", "LEAVE", "HOLIDAY"];

/** Small coloured marker + label for a type, used wherever a type is shown read-only. */
export function TypeTag({ type, className }: { type: PlanningItemType; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm text-text-secondary", className)}>
      <span className={cn("h-2 w-2 shrink-0 rounded-full", PLANNING_TYPE_META[type].dot)} aria-hidden="true" />
      {PLANNING_ITEM_TYPE_LABEL[type]}
    </span>
  );
}

/**
 * Pick one `PlanningItemType`. Chips instead of a dropdown so every option is visible at once;
 * the line underneath explains the selected one. `disabled` renders the current type read-only
 * (a type can't be changed once an item exists).
 */
export function TypePicker({
  value,
  onChange,
  disabled,
  label = "Type",
  showHint = true,
}: {
  value: PlanningItemType;
  onChange: (type: PlanningItemType) => void;
  disabled?: boolean;
  label?: string;
  showHint?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-text-secondary">{label}</span>
      {disabled ? (
        <TypeTag type={value} className="h-8" />
      ) : (
        <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
          {ORDER.map((type) => {
            const selected = type === value;
            return (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange(type)}
                className={cn(
                  "inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border px-2.5 text-sm transition-colors",
                  selected
                    ? "border-accent bg-accent/10 text-text-primary"
                    : "border-border-default bg-surface text-text-secondary hover:border-text-muted hover:text-text-primary",
                )}
              >
                <span className={cn("h-2 w-2 rounded-full", PLANNING_TYPE_META[type].dot)} aria-hidden="true" />
                {PLANNING_ITEM_TYPE_LABEL[type]}
              </button>
            );
          })}
        </div>
      )}
      {showHint && <p className="text-xs text-text-muted">{PLANNING_TYPE_META[value].hint}</p>}
    </div>
  );
}
