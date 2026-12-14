"use client";

import { Button } from "@/components/ui/Button";
import { SegmentedControl } from "./SegmentedControl";

export type PlanningView = "calendar" | "list" | "programs";

const VIEW_OPTIONS = [
  { value: "calendar", label: "Calendar" },
  { value: "list", label: "List" },
  { value: "programs", label: "Programs" },
] as const satisfies readonly { value: PlanningView; label: string }[];

/**
 * The single control row shared by the personal and platform planning pages: view switch on the
 * left, page-specific filters (`children`) and the "New item" action on the right. The action is
 * hidden on the Programs view, which has its own "New program" button.
 */
export function PlanningToolbar({
  view,
  onViewChange,
  onCreate,
  children,
}: {
  view: PlanningView;
  onViewChange: (view: PlanningView) => void;
  /** Omit when the caller can't create items (e.g. a platform member without planning rights). */
  onCreate?: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <SegmentedControl ariaLabel="Planning view" options={[...VIEW_OPTIONS]} value={view} onChange={onViewChange} />
      <div className="flex flex-wrap items-center gap-4">
        {children}
        {onCreate && view !== "programs" && (
          <Button size="sm" onClick={onCreate}>
            New item
          </Button>
        )}
      </div>
    </div>
  );
}
