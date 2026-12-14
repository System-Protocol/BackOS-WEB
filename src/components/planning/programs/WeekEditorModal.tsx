"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { cn } from "@/lib/utils/cn";
import {
  PLANNING_ITEM_TYPE_LABEL,
  PLANNING_WEEKDAY_LABEL,
  PLANNING_WEEKDAY_ORDER,
  PLANNING_WEEKDAY_SHORT_LABEL,
} from "@/lib/utils/planning-labels";
import { PLANNING_TYPE_META } from "@/lib/utils/planning-theme";
import { draftError, EntryFields, newDraft, timeSummary, type EntryDraft } from "./ProgramEntryEditor";
import type { PlanningWeekDay } from "@/types";
import type { ProgramDayPayload, UpsertWeekPayload } from "@/lib/api/planning-programs";

type DraftDays = Record<PlanningWeekDay, EntryDraft[]>;

function draftsFromDays(days: ProgramDayPayload[] | undefined): DraftDays {
  const drafts = {} as DraftDays;
  for (const day of PLANNING_WEEKDAY_ORDER) drafts[day] = [];
  for (const day of days ?? []) {
    drafts[day.dayOfWeek] = [...day.entries]
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((entry) =>
        newDraft({
          type: entry.type,
          title: entry.title,
          description: entry.description ?? "",
          startTime: entry.startTime ?? "",
          endTime: entry.endTime ?? "",
        }),
      );
  }
  return drafts;
}

const IconButton = ({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    disabled={disabled}
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    className="h-7 w-7 cursor-pointer rounded text-text-muted transition-colors hover:bg-surface-hover hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
  >
    {children}
  </button>
);

function EntryRow({
  draft,
  isOpen,
  isFirst,
  isLast,
  onToggle,
  onChange,
  onMove,
  onRemove,
}: {
  draft: EntryDraft;
  isOpen: boolean;
  isFirst: boolean;
  isLast: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<EntryDraft>) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}) {
  const problem = isOpen ? draftError(draft) : null;

  if (isOpen) {
    return (
      <li className="rounded-md border border-accent/60 bg-surface p-4">
        <EntryFields draft={draft} onChange={onChange} />
        <div className="mt-4 flex items-center justify-between gap-3">
          {problem ? <p className="text-xs text-red-300">{problem}</p> : <span />}
          <Button type="button" size="sm" variant="secondary" disabled={Boolean(problem)} onClick={onToggle}>
            Done
          </Button>
        </div>
      </li>
    );
  }

  return (
    <li>
      <div
        role="button"
        tabIndex={0}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggle();
          }
        }}
        className={cn(
          "flex cursor-pointer items-center gap-3 rounded-md border border-l-2 border-border-subtle bg-surface py-2 pl-3 pr-1.5 transition-colors hover:bg-surface-hover",
          PLANNING_TYPE_META[draft.type].bar,
        )}
      >
        <span className="w-28 shrink-0 text-xs tabular-nums text-text-muted">{timeSummary(draft)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm text-text-primary">{draft.title.trim() || "Untitled entry"}</span>
          <span className="block text-xs text-text-muted">{PLANNING_ITEM_TYPE_LABEL[draft.type]}</span>
        </span>
        <span className="flex shrink-0 items-center">
          <IconButton label="Move up" disabled={isFirst} onClick={() => onMove(-1)}>
            ↑
          </IconButton>
          <IconButton label="Move down" disabled={isLast} onClick={() => onMove(1)}>
            ↓
          </IconButton>
          <IconButton label="Remove entry" onClick={onRemove}>
            ✕
          </IconButton>
        </span>
      </div>
    </li>
  );
}

function WeekEditorBody({
  onClose,
  onSubmit,
  weekIndex,
  initialDays,
  initialDay,
  isSubmitting,
  error,
}: {
  onClose: () => void;
  onSubmit: (weekIndex: number, payload: UpsertWeekPayload) => void;
  weekIndex: number;
  initialDays?: ProgramDayPayload[];
  initialDay?: PlanningWeekDay;
  isSubmitting: boolean;
  error?: string | null;
}) {
  const [drafts, setDrafts] = useState<DraftDays>(() => draftsFromDays(initialDays));
  const [activeDay, setActiveDay] = useState<PlanningWeekDay>(initialDay ?? "MONDAY");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [composer, setComposer] = useState<EntryDraft | null>(null);
  const [composerExtraDays, setComposerExtraDays] = useState<PlanningWeekDay[]>([]);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const dayEntries = drafts[activeDay];
  const totalEntries = PLANNING_WEEKDAY_ORDER.reduce((sum, day) => sum + drafts[day].length, 0);
  const filledDays = PLANNING_WEEKDAY_ORDER.filter((day) => drafts[day].length > 0).length;

  const switchDay = (day: PlanningWeekDay) => {
    setActiveDay(day);
    setOpenKey(null);
    setComposer(null);
    setComposerExtraDays([]);
    setComposerError(null);
  };

  const patchEntry = (day: PlanningWeekDay, key: string, patch: Partial<EntryDraft>) =>
    setDrafts((prev) => ({ ...prev, [day]: prev[day].map((d) => (d.key === key ? { ...d, ...patch } : d)) }));

  const removeEntry = (day: PlanningWeekDay, key: string) =>
    setDrafts((prev) => ({ ...prev, [day]: prev[day].filter((d) => d.key !== key) }));

  const moveEntry = (day: PlanningWeekDay, index: number, direction: -1 | 1) =>
    setDrafts((prev) => {
      const list = [...prev[day]];
      const target = index + direction;
      if (target < 0 || target >= list.length) return prev;
      [list[index], list[target]] = [list[target], list[index]];
      return { ...prev, [day]: list };
    });

  const startComposer = () => {
    setOpenKey(null);
    setComposerError(null);
    setComposerExtraDays([]);
    setComposer(newDraft());
  };

  const confirmComposer = () => {
    if (!composer) return;
    const problem = draftError(composer);
    if (problem) {
      setComposerError(problem);
      return;
    }
    const targets = [activeDay, ...composerExtraDays];
    setDrafts((prev) => {
      const next = { ...prev };
      for (const day of targets) {
        const copy = day === activeDay ? composer : newDraft({ type: composer.type, title: composer.title, description: composer.description, startTime: composer.startTime, endTime: composer.endTime });
        next[day] = [...next[day], copy];
      }
      return next;
    });
    setComposer(null);
    setComposerExtraDays([]);
    setComposerError(null);
  };

  const toggleExtraDay = (day: PlanningWeekDay) =>
    setComposerExtraDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (composer && composer.title.trim()) {
      setValidationError("An entry is still being added. Add it to the day or cancel it before saving the week.");
      return;
    }

    const days: ProgramDayPayload[] = [];
    for (const day of PLANNING_WEEKDAY_ORDER) {
      const list = drafts[day];
      if (list.length === 0) continue;

      for (const draft of list) {
        const problem = draftError(draft);
        if (problem) {
          setValidationError(`${PLANNING_WEEKDAY_LABEL[day]}: ${problem}`);
          setActiveDay(day);
          setOpenKey(draft.key);
          setComposer(null);
          return;
        }
      }

      days.push({
        dayOfWeek: day,
        entries: list.map((draft, index) => ({
          type: draft.type,
          title: draft.title.trim(),
          description: draft.description.trim() || undefined,
          startTime: draft.startTime || undefined,
          endTime: draft.endTime || undefined,
          order: index,
        })),
      });
    }

    onSubmit(weekIndex, { days });
  };

  const otherDays = PLANNING_WEEKDAY_ORDER.filter((day) => day !== activeDay);
  const targetCount = 1 + composerExtraDays.length;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {(error || validationError) && <Alert variant="error">{error ?? validationError}</Alert>}

      <div role="tablist" aria-label="Day of the week" className="grid grid-cols-7 gap-1">
        {PLANNING_WEEKDAY_ORDER.map((day) => {
          const count = drafts[day].length;
          const selected = day === activeDay;
          return (
            <button
              key={day}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-label={`${PLANNING_WEEKDAY_LABEL[day]}, ${count} ${count === 1 ? "entry" : "entries"}`}
              onClick={() => switchDay(day)}
              className={cn(
                "flex cursor-pointer flex-col items-center gap-0.5 rounded-md border px-1 py-2 text-sm transition-colors",
                selected
                  ? "border-accent bg-accent/10 text-text-primary"
                  : "border-border-subtle bg-surface text-text-secondary hover:border-border-default hover:text-text-primary",
              )}
            >
              {PLANNING_WEEKDAY_SHORT_LABEL[day]}
              <span className={cn("text-xs tabular-nums", count > 0 ? "text-accent-hover" : "text-text-muted")}>
                {count > 0 ? count : "–"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex max-h-[52vh] min-h-48 flex-col gap-3 overflow-y-auto pr-1">
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm font-medium text-text-primary">{PLANNING_WEEKDAY_LABEL[activeDay]}</h3>
          <span className="text-xs text-text-muted">
            {dayEntries.length === 0 ? "Nothing planned" : `${dayEntries.length} ${dayEntries.length === 1 ? "entry" : "entries"}`}
          </span>
        </div>

        {dayEntries.length > 0 && (
          <ul className="flex flex-col gap-2">
            {dayEntries.map((draft, index) => (
              <EntryRow
                key={draft.key}
                draft={draft}
                isOpen={openKey === draft.key}
                isFirst={index === 0}
                isLast={index === dayEntries.length - 1}
                onToggle={() => setOpenKey((k) => (k === draft.key ? null : draft.key))}
                onChange={(patch) => patchEntry(activeDay, draft.key, patch)}
                onMove={(direction) => moveEntry(activeDay, index, direction)}
                onRemove={() => removeEntry(activeDay, draft.key)}
              />
            ))}
          </ul>
        )}

        {composer ? (
          <div className="rounded-md border border-border-default bg-surface p-4">
            <p className="mb-3 text-sm font-medium text-text-primary">New entry on {PLANNING_WEEKDAY_LABEL[activeDay]}</p>
            <EntryFields draft={composer} onChange={(patch) => setComposer((c) => (c ? { ...c, ...patch } : c))} autoFocus />

            <div className="mt-4 flex flex-col gap-1.5">
              <span className="text-sm font-medium text-text-secondary">Also add it on</span>
              <div className="flex flex-wrap gap-1.5">
                {otherDays.map((day) => {
                  const on = composerExtraDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleExtraDay(day)}
                      className={cn(
                        "h-7 cursor-pointer rounded-md border px-2.5 text-sm transition-colors",
                        on
                          ? "border-accent bg-accent/10 text-text-primary"
                          : "border-border-default text-text-muted hover:text-text-primary",
                      )}
                    >
                      {PLANNING_WEEKDAY_SHORT_LABEL[day]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              {composerError ? <p className="text-xs text-red-300">{composerError}</p> : <span />}
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setComposer(null);
                    setComposerExtraDays([]);
                    setComposerError(null);
                  }}
                >
                  Cancel
                </Button>
                <Button type="button" size="sm" onClick={confirmComposer}>
                  {targetCount === 1 ? "Add to this day" : `Add to ${targetCount} days`}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={startComposer}
            className="flex h-10 cursor-pointer items-center justify-center rounded-md border border-dashed border-border-default text-sm text-text-secondary transition-colors hover:border-text-muted hover:text-text-primary"
          >
            + Add an entry
          </button>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-4">
        <p className="text-xs text-text-muted">
          {totalEntries === 0
            ? "No entries yet. Saving creates an empty week."
            : `${totalEntries} ${totalEntries === 1 ? "entry" : "entries"} across ${filledDays} ${filledDays === 1 ? "day" : "days"}`}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" isLoading={isSubmitting}>
            Save week
          </Button>
        </div>
      </div>
    </form>
  );
}

/**
 * Create-or-replace editor for one week of a `PlanningProgram` (`PUT .../weeks/:weekIndex`).
 * Work one day at a time: pick a day, add entries, optionally copy a new entry onto other days.
 * Saving replaces the whole week; days left empty are simply not sent.
 */
export function WeekEditorModal({
  isOpen,
  onClose,
  onSubmit,
  weekIndex,
  initialDays,
  initialDay,
  isSubmitting,
  error,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (weekIndex: number, payload: UpsertWeekPayload) => void;
  weekIndex: number;
  /** Existing days for this week, when editing - omit/empty when adding a brand-new week. */
  initialDays?: ProgramDayPayload[];
  /** Day to open on, e.g. the day clicked in the week grid. Defaults to Monday. */
  initialDay?: PlanningWeekDay;
  isSubmitting: boolean;
  error?: string | null;
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Week ${weekIndex + 1}`} maxWidthClass="max-w-2xl">
      <WeekEditorBody
        key={weekIndex}
        onClose={onClose}
        onSubmit={onSubmit}
        weekIndex={weekIndex}
        initialDays={initialDays}
        initialDay={initialDay}
        isSubmitting={isSubmitting}
        error={error}
      />
    </Modal>
  );
}
