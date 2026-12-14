"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { TypePicker } from "./TypePicker";
import { SegmentedControl } from "./SegmentedControl";
import type { PlanningEntry, PlanningItemStatus, PlanningItemType } from "@/types";
import type { PlanningEntryPayload } from "@/lib/api/planning";
import { START_END_PLANNING_TYPES } from "@/lib/utils/planning-labels";
import { PLANNING_STATUS_LABEL } from "@/lib/utils/planning-theme";
import {
  combineDateAndTime,
  formatDuration,
  startOfDay,
  toDateInputValue,
  toTimeInputValue,
} from "@/lib/utils/date";

const DEFAULT_START_TIME = "09:00";
const DEFAULT_DURATION_MS = 60 * 60 * 1000;
const PICKER = "[color-scheme:dark]";

const STATUS_OPTIONS = (Object.keys(PLANNING_STATUS_LABEL) as PlanningItemStatus[]).map((value) => ({
  value,
  label: PLANNING_STATUS_LABEL[value],
}));

/**
 * Create / edit a planning item. The form is mounted fresh every time the modal opens (see
 * `PlanningEntryFormModal`), so values never leak from one item to the next.
 */
function EntryForm({
  onClose,
  onSubmit,
  initial,
  isSubmitting,
  error,
  defaultDate,
}: {
  onClose: () => void;
  onSubmit: (payload: PlanningEntryPayload) => void;
  initial?: PlanningEntry | null;
  isSubmitting: boolean;
  error?: string | null;
  defaultDate?: Date | null;
}) {
  const seedDay = defaultDate ?? startOfDay(new Date());
  const seedStart = initial?.startAt ?? null;
  const seedEnd = initial?.endAt ?? null;
  const seedSingle = initial?.dueDate ?? initial?.targetDate ?? null;

  const [type, setType] = useState<PlanningItemType>(initial?.type ?? "TASK");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [status, setStatus] = useState<PlanningItemStatus>(initial?.status ?? "TODO");

  const [startDate, setStartDate] = useState(toDateInputValue(seedStart) || toDateInputValue(seedDay));
  const [startTime, setStartTime] = useState(toTimeInputValue(seedStart) || DEFAULT_START_TIME);
  const [endDate, setEndDate] = useState(toDateInputValue(seedEnd) || toDateInputValue(seedStart) || toDateInputValue(seedDay));
  const [endTime, setEndTime] = useState(toTimeInputValue(seedEnd) || "10:00");

  const [singleDate, setSingleDate] = useState(toDateInputValue(seedSingle) || toDateInputValue(seedDay));
  const [singleTime, setSingleTime] = useState(toTimeInputValue(seedSingle) || DEFAULT_START_TIME);

  const [touched, setTouched] = useState(false);

  const isScheduled = START_END_PLANNING_TYPES.includes(type);
  const hasStatus = type === "TASK" || type === "MILESTONE";
  const singleLabel = type === "MILESTONE" ? "Target date" : "Due date";

  const start = combineDateAndTime(startDate, startTime);
  const end = combineDateAndTime(endDate, endTime);
  const durationMs = start && end ? end.getTime() - start.getTime() : 0;

  /** Moving the start moves the end with it, so the duration the person chose is kept. */
  const changeStart = (nextDate: string, nextTime: string) => {
    const nextStart = combineDateAndTime(nextDate, nextTime);
    setStartDate(nextDate);
    setStartTime(nextTime);
    if (!nextStart) return;
    const keep = durationMs > 0 ? durationMs : DEFAULT_DURATION_MS;
    const nextEnd = new Date(nextStart.getTime() + keep);
    setEndDate(toDateInputValue(nextEnd));
    setEndTime(toTimeInputValue(nextEnd));
  };

  const titleError = touched && !title.trim() ? "Give this item a title." : undefined;
  const startError = touched && isScheduled && !start ? "Choose a start date." : undefined;
  const endError =
    touched && isScheduled
      ? !end
        ? "Choose an end date."
        : start && end.getTime() <= start.getTime()
          ? "The end must be after the start."
          : undefined
      : undefined;
  const singleError = touched && (type === "TASK" || type === "MILESTONE") && !combineDateAndTime(singleDate, singleTime)
    ? `Choose a ${singleLabel.toLowerCase()}.`
    : undefined;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!title.trim()) return;

    // On edit the description is always sent (even empty) so it can be cleared: an `undefined`
    // value is dropped from the JSON body and the backend would keep the old text.
    const payload: PlanningEntryPayload = {
      type,
      title: title.trim(),
      description: initial ? description.trim() : description.trim() || undefined,
    };

    if (isScheduled) {
      if (!start || !end || end.getTime() <= start.getTime()) return;
      payload.startAt = start.toISOString();
      payload.endAt = end.toISOString();
    }
    if (type === "TASK" || type === "MILESTONE") {
      const when = combineDateAndTime(singleDate, singleTime);
      if (!when) return;
      if (type === "TASK") payload.dueDate = when.toISOString();
      else payload.targetDate = when.toISOString();
      payload.status = status;
    }
    onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      {error && <Alert variant="error">{error}</Alert>}

      <TypePicker value={type} onChange={setType} disabled={Boolean(initial)} />

      <Input
        label="Title"
        placeholder={type === "TASK" ? "e.g. Send the weekly report" : "e.g. Team sync"}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        error={titleError}
        autoFocus
      />

      {isScheduled && (
        <fieldset className="flex flex-col gap-3 rounded-md border border-border-subtle p-3.5">
          <legend className="px-1.5 text-sm font-medium text-text-secondary">When</legend>
          <div className="grid grid-cols-[4.5rem_1fr_7.5rem] items-start gap-x-3 gap-y-3">
            <span className="pt-2.5 text-sm text-text-muted">Starts</span>
            <Input
              aria-label="Start date"
              type="date"
              className={PICKER}
              value={startDate}
              onChange={(e) => changeStart(e.target.value, startTime)}
              error={startError}
            />
            <Input
              aria-label="Start time"
              type="time"
              className={PICKER}
              value={startTime}
              onChange={(e) => changeStart(startDate, e.target.value)}
            />
            <span className="pt-2.5 text-sm text-text-muted">Ends</span>
            <Input
              aria-label="End date"
              type="date"
              className={PICKER}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              error={endError}
            />
            <Input
              aria-label="End time"
              type="time"
              className={PICKER}
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>
          {durationMs > 0 && <p className="text-xs text-text-muted">Duration: {formatDuration(durationMs)}</p>}
        </fieldset>
      )}

      {hasStatus && (
        <fieldset className="flex flex-col gap-3 rounded-md border border-border-subtle p-3.5">
          <legend className="px-1.5 text-sm font-medium text-text-secondary">{type === "TASK" ? "Due" : "Target"}</legend>
          <div className="grid grid-cols-[1fr_7.5rem] items-start gap-3">
            <Input
              aria-label={singleLabel}
              type="date"
              className={PICKER}
              value={singleDate}
              onChange={(e) => setSingleDate(e.target.value)}
              error={singleError}
            />
            <Input
              aria-label={`${singleLabel} time`}
              type="time"
              className={PICKER}
              value={singleTime}
              onChange={(e) => setSingleTime(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm text-text-muted">Status</span>
            <SegmentedControl ariaLabel="Status" options={STATUS_OPTIONS} value={status} onChange={setStatus} className="self-start" />
          </div>
        </fieldset>
      )}

      <Textarea
        label="Description"
        placeholder="Optional details…"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />

      <div className="flex justify-end gap-2 border-t border-border-subtle pt-4">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" size="sm" isLoading={isSubmitting}>
          {initial ? "Save changes" : "Create item"}
        </Button>
      </div>
    </form>
  );
}

export function PlanningEntryFormModal({
  isOpen,
  onClose,
  onSubmit,
  initial,
  isSubmitting,
  error,
  defaultDate,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: PlanningEntryPayload) => void;
  initial?: PlanningEntry | null;
  isSubmitting: boolean;
  error?: string | null;
  /** Pre-fills the date - used when the form is opened from a calendar day. */
  defaultDate?: Date | null;
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={initial ? "Edit item" : "New item"} maxWidthClass="max-w-xl">
      <EntryForm
        key={initial?.id ?? "new"}
        onClose={onClose}
        onSubmit={onSubmit}
        initial={initial}
        isSubmitting={isSubmitting}
        error={error}
        defaultDate={defaultDate}
      />
    </Modal>
  );
}
