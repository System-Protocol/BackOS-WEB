"use client";

import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { TypePicker } from "../TypePicker";
import type { PlanningItemType } from "@/types";

/**
 * Editing model for one entry of a program day (`PlanningProgramEntry` on the backend). Times
 * are plain "HH:mm" strings because a program entry isn't tied to a real date until the program
 * is applied; both are optional.
 */
export interface EntryDraft {
  /** Stable React key - the backend only assigns real ids once the week is saved. */
  key: string;
  type: PlanningItemType;
  title: string;
  description: string;
  startTime: string;
  endTime: string;
}

let draftSeq = 0;

export function newDraft(patch: Partial<Omit<EntryDraft, "key">> = {}): EntryDraft {
  draftSeq += 1;
  return { key: `draft-${draftSeq}`, type: "EVENT", title: "", description: "", startTime: "", endTime: "", ...patch };
}

/** Returns a message when the draft can't be saved yet, null when it's fine. */
export function draftError(draft: EntryDraft): string | null {
  if (!draft.title.trim()) return "Give this entry a title.";
  if (draft.startTime && draft.endTime && draft.endTime <= draft.startTime) {
    return "The end time must be after the start time.";
  }
  return null;
}

/** "09:00 – 10:30", "From 09:00", "Until 10:30" or "Any time". */
export function timeSummary(draft: Pick<EntryDraft, "startTime" | "endTime">): string {
  if (draft.startTime && draft.endTime) return `${draft.startTime} – ${draft.endTime}`;
  if (draft.startTime) return `From ${draft.startTime}`;
  if (draft.endTime) return `Until ${draft.endTime}`;
  return "Any time";
}

/** The form fields of a program entry. Used both to create a new entry and to edit an existing one. */
export function EntryFields({
  draft,
  onChange,
  autoFocus,
}: {
  draft: EntryDraft;
  onChange: (patch: Partial<EntryDraft>) => void;
  autoFocus?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <TypePicker value={draft.type} onChange={(type) => onChange({ type })} />

      <Input
        label="Title"
        placeholder="e.g. Morning run, Maths lecture…"
        value={draft.title}
        onChange={(e) => onChange({ title: e.target.value })}
        autoFocus={autoFocus}
      />

      <div className="flex flex-col gap-1.5">
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Starts at"
            type="time"
            className="[color-scheme:dark]"
            value={draft.startTime}
            onChange={(e) => onChange({ startTime: e.target.value })}
          />
          <Input
            label="Ends at"
            type="time"
            className="[color-scheme:dark]"
            value={draft.endTime}
            onChange={(e) => onChange({ endTime: e.target.value })}
          />
        </div>
        <p className="text-xs text-text-muted">Optional. Without hours, the entry belongs to the day as a whole.</p>
      </div>

      <Textarea
        label="Notes"
        placeholder="Optional details…"
        value={draft.description}
        onChange={(e) => onChange({ description: e.target.value })}
      />
    </div>
  );
}
