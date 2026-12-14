"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/lib/toast/ToastContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { PLANNING_ITEM_TYPE_LABEL } from "@/lib/utils/planning-labels";
import { PLANNING_TYPE_META } from "@/lib/utils/planning-theme";
import { cn } from "@/lib/utils/cn";
import { SegmentedControl } from "../SegmentedControl";
import { ProgramWeekGrid } from "./ProgramWeekGrid";
import { ScheduleControl, programStatus } from "./ScheduleControl";
import { WeekEditorModal } from "./WeekEditorModal";
import type { PlanningProgram, PlanningProgramPreview, PlanningProgramWeek, PlanningWeekDay } from "@/types";
import type { ProgramDayPayload, ProgramsApiSurface, ScheduleProgramPayload } from "@/lib/api/planning-programs";

type Tab = "content" | "activation" | "place";

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function weekToInitialDays(week: PlanningProgramWeek): ProgramDayPayload[] {
  return week.days.map((day) => ({
    dayOfWeek: day.dayOfWeek,
    entries: day.entries.map((entry) => ({
      type: entry.type,
      title: entry.title,
      description: entry.description ?? undefined,
      startTime: entry.startTime ?? undefined,
      endTime: entry.endTime ?? undefined,
      order: entry.order,
    })),
  }));
}

function Block({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-md border border-border-subtle p-4">
      <div>
        <h3 className="text-sm font-medium text-text-primary">{title}</h3>
        <p className="mt-0.5 text-xs text-text-muted">{description}</p>
      </div>
      {children}
    </section>
  );
}

export function ProgramDetailModal({
  programId,
  api,
  canManage,
  onClose,
  onDeleted,
  /** Called after `apply`/`generate` create real entries, so the parent's calendar can refetch. */
  onEntriesGenerated,
}: {
  programId: string | null;
  api: ProgramsApiSurface;
  canManage: boolean;
  onClose: () => void;
  onDeleted: () => void;
  onEntriesGenerated?: () => void;
}) {
  const toast = useToast();
  const [program, setProgram] = useState<PlanningProgram | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("content");

  const load = async (id: string) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      setProgram(await api.getById(id));
    } catch (err) {
      setLoadError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (programId) {
      setTab("content");
      void load(programId);
    } else {
      setProgram(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [programId]);

  // --- Info editing ---
  const [editingInfo, setEditingInfo] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [descriptionDraft, setDescriptionDraft] = useState("");
  const [cycleDraft, setCycleDraft] = useState("1");
  const [infoSubmitting, setInfoSubmitting] = useState(false);
  const [infoError, setInfoError] = useState<string | null>(null);

  const startEditingInfo = () => {
    if (!program) return;
    setNameDraft(program.name);
    setDescriptionDraft(program.description ?? "");
    setCycleDraft(String(program.cycleWeeks));
    setInfoError(null);
    setEditingInfo(true);
  };

  const saveInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!program) return;
    const cycle = Number(cycleDraft);
    if (!nameDraft.trim()) {
      setInfoError("Give the program a name.");
      return;
    }
    if (!Number.isInteger(cycle) || cycle < 1) {
      setInfoError("The repeat cycle must be a whole number of weeks, at least 1.");
      return;
    }
    setInfoSubmitting(true);
    setInfoError(null);
    try {
      const updated = await api.update(program.id, {
        name: nameDraft.trim(),
        description: descriptionDraft.trim() || undefined,
        cycleWeeks: cycle,
      });
      setProgram((prev) => (prev ? { ...prev, ...updated } : updated));
      setEditingInfo(false);
      toast.push("Program updated.", "success");
    } catch (err) {
      setInfoError(getErrorMessage(err));
    } finally {
      setInfoSubmitting(false);
    }
  };

  // --- Schedule ---
  const [scheduleSubmitting, setScheduleSubmitting] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  const handleSchedule = async (payload: ScheduleProgramPayload) => {
    if (!program) return;
    setScheduleSubmitting(true);
    setScheduleError(null);
    try {
      const updated = await api.schedule(program.id, payload);
      setProgram((prev) => (prev ? { ...prev, ...updated } : updated));
      toast.push("Activation saved.", "success");
    } catch (err) {
      setScheduleError(getErrorMessage(err));
    } finally {
      setScheduleSubmitting(false);
    }
  };

  // --- Weeks ---
  const [weekEditor, setWeekEditor] = useState<{
    weekIndex: number;
    initialDays?: ProgramDayPayload[];
    initialDay?: PlanningWeekDay;
  } | null>(null);
  const [weekSubmitting, setWeekSubmitting] = useState(false);
  const [weekError, setWeekError] = useState<string | null>(null);
  const [deletingWeekIndex, setDeletingWeekIndex] = useState<number | null>(null);
  const [weekDeleteSubmitting, setWeekDeleteSubmitting] = useState(false);

  const weeks = [...(program?.weeks ?? [])].sort((a, b) => a.weekIndex - b.weekIndex);
  const nextWeekIndex = weeks.length ? Math.max(...weeks.map((w) => w.weekIndex)) + 1 : 0;

  const openWeekEditor = (next: NonNullable<typeof weekEditor>) => {
    setWeekError(null);
    setWeekEditor(next);
  };

  const handleWeekSubmit: React.ComponentProps<typeof WeekEditorModal>["onSubmit"] = async (weekIndex, payload) => {
    if (!program) return;
    setWeekSubmitting(true);
    setWeekError(null);
    try {
      const updated = await api.upsertWeek(program.id, weekIndex, payload);
      setProgram(updated);
      setWeekEditor(null);
      toast.push(`Week ${weekIndex + 1} saved.`, "success");
    } catch (err) {
      setWeekError(getErrorMessage(err));
    } finally {
      setWeekSubmitting(false);
    }
  };

  const confirmDeleteWeek = async () => {
    if (!program || deletingWeekIndex === null) return;
    setWeekDeleteSubmitting(true);
    try {
      await api.deleteWeek(program.id, deletingWeekIndex);
      await load(program.id);
      toast.push("Week deleted.", "success");
      setDeletingWeekIndex(null);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setWeekDeleteSubmitting(false);
    }
  };

  // --- Preview / Apply / Generate ---
  const [previewDate, setPreviewDate] = useState(todayIso());
  const [preview, setPreview] = useState<PlanningProgramPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const runPreview = async () => {
    if (!program) return;
    setPreviewLoading(true);
    setPreviewError(null);
    try {
      setPreview(await api.preview(program.id, previewDate));
    } catch (err) {
      setPreviewError(getErrorMessage(err));
    } finally {
      setPreviewLoading(false);
    }
  };

  const [applyDate, setApplyDate] = useState(todayIso());
  const [applySubmitting, setApplySubmitting] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  const runApply = async () => {
    if (!program) return;
    setApplySubmitting(true);
    setApplyError(null);
    try {
      const created = await api.apply(program.id, { date: applyDate });
      toast.push(
        created.length ? `${created.length} item(s) placed on ${applyDate}.` : "Nothing to place on that date.",
        "success",
      );
      onEntriesGenerated?.();
    } catch (err) {
      setApplyError(getErrorMessage(err));
    } finally {
      setApplySubmitting(false);
    }
  };

  const [rangeStart, setRangeStart] = useState(todayIso());
  const [rangeEnd, setRangeEnd] = useState(todayIso());
  const [generateSubmitting, setGenerateSubmitting] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const rangeInvalid = Boolean(rangeStart && rangeEnd && rangeEnd < rangeStart);

  const runGenerate = async () => {
    if (!program || rangeInvalid) return;
    setGenerateSubmitting(true);
    setGenerateError(null);
    try {
      const result = await api.generate(program.id, { rangeStart, rangeEnd });
      toast.push(`${result.generatedCount} item(s) placed between ${rangeStart} and ${rangeEnd}.`, "success");
      onEntriesGenerated?.();
    } catch (err) {
      setGenerateError(getErrorMessage(err));
    } finally {
      setGenerateSubmitting(false);
    }
  };

  // --- Delete program ---
  const [deleteProgramOpen, setDeleteProgramOpen] = useState(false);
  const [deleteProgramSubmitting, setDeleteProgramSubmitting] = useState(false);

  const confirmDeleteProgram = async () => {
    if (!program) return;
    setDeleteProgramSubmitting(true);
    try {
      await api.delete(program.id);
      toast.push("Program deleted.", "success");
      setDeleteProgramOpen(false);
      onDeleted();
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setDeleteProgramSubmitting(false);
    }
  };

  const status = program ? programStatus(program) : null;
  const tabs = [
    { value: "content" as const, label: "Content" },
    ...(canManage
      ? [
          { value: "activation" as const, label: "Activation" },
          { value: "place" as const, label: "Place on planning" },
        ]
      : []),
  ];

  return (
    <>
      <Modal isOpen={Boolean(programId)} onClose={onClose} title={program?.name ?? "Program"} maxWidthClass="max-w-3xl">
        {isLoading && !program ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : loadError ? (
          <Alert variant="error">{loadError}</Alert>
        ) : program ? (
          <div className="flex flex-col gap-5">
            {/* --- Summary / info editing --- */}
            {editingInfo ? (
              <form onSubmit={saveInfo} className="flex flex-col gap-4 rounded-md border border-border-subtle p-4">
                {infoError && <Alert variant="error">{infoError}</Alert>}
                <Input label="Name" value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} autoFocus />
                <Textarea label="Description" value={descriptionDraft} onChange={(e) => setDescriptionDraft(e.target.value)} />
                <Input
                  label="Repeat cycle (weeks)"
                  type="number"
                  min={1}
                  className="w-28"
                  value={cycleDraft}
                  onChange={(e) => setCycleDraft(e.target.value)}
                />
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setEditingInfo(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" isLoading={infoSubmitting}>
                    Save changes
                  </Button>
                </div>
              </form>
            ) : (
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {status && <Badge tone={status.tone}>{status.label}</Badge>}
                    <span className="text-xs text-text-muted">
                      Repeats every {program.cycleWeeks} {program.cycleWeeks === 1 ? "week" : "weeks"}
                    </span>
                  </div>
                  <p className={cn("mt-2 text-sm", program.description ? "text-text-secondary" : "text-text-muted")}>
                    {program.description || "No description."}
                  </p>
                </div>
                {canManage && (
                  <Button variant="secondary" size="sm" onClick={startEditingInfo}>
                    Edit details
                  </Button>
                )}
              </div>
            )}

            {tabs.length > 1 && (
              <SegmentedControl ariaLabel="Program section" options={tabs} value={tab} onChange={setTab} className="self-start" />
            )}

            {/* --- Content: the weeks --- */}
            {tab === "content" && (
              <section className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-text-muted">
                    {canManage ? "Select a day to add or edit its entries." : "Entries planned in each week of the cycle."}
                  </p>
                  {canManage && (
                    <Button size="sm" variant="secondary" onClick={() => openWeekEditor({ weekIndex: nextWeekIndex })}>
                      Add week
                    </Button>
                  )}
                </div>

                {weeks.length === 0 ? (
                  <div className="flex flex-col items-center gap-3 rounded-md border border-dashed border-border-default px-6 py-10 text-center">
                    <p className="text-sm text-text-primary">This program has no weeks yet.</p>
                    <p className="max-w-xs text-xs text-text-muted">Add a week, then fill in the days it covers.</p>
                    {canManage && (
                      <Button size="sm" onClick={() => openWeekEditor({ weekIndex: nextWeekIndex })}>
                        Add the first week
                      </Button>
                    )}
                  </div>
                ) : (
                  weeks.map((week) => (
                    <div key={week.id} className="flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-medium text-text-primary">Week {week.weekIndex + 1}</h3>
                        {canManage && (
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openWeekEditor({ weekIndex: week.weekIndex, initialDays: weekToInitialDays(week) })}
                            >
                              Edit week
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-400 hover:text-red-300"
                              onClick={() => setDeletingWeekIndex(week.weekIndex)}
                            >
                              Delete
                            </Button>
                          </div>
                        )}
                      </div>
                      <ProgramWeekGrid
                        week={week}
                        onSelectDay={
                          canManage
                            ? (day) =>
                                openWeekEditor({
                                  weekIndex: week.weekIndex,
                                  initialDays: weekToInitialDays(week),
                                  initialDay: day,
                                })
                            : undefined
                        }
                      />
                    </div>
                  ))
                )}
              </section>
            )}

            {/* --- Activation --- */}
            {tab === "activation" && canManage && (
              <>
                <ScheduleControl program={program} onSubmit={handleSchedule} isSubmitting={scheduleSubmitting} error={scheduleError} />
                <div className="flex items-center justify-between gap-3 rounded-md border border-border-subtle p-4">
                  <div>
                    <p className="text-sm font-medium text-text-primary">Delete this program</p>
                    <p className="text-xs text-text-muted">Items already placed on your planning are kept.</p>
                  </div>
                  <Button variant="danger" size="sm" onClick={() => setDeleteProgramOpen(true)}>
                    Delete program
                  </Button>
                </div>
              </>
            )}

            {/* --- Place on planning --- */}
            {tab === "place" && canManage && (
              <div className="flex flex-col gap-3">
                <Block title="Preview a date" description="See what the program holds on a given day, without changing anything.">
                  <div className="flex flex-wrap items-end gap-2">
                    <Input
                      aria-label="Preview date"
                      type="date"
                      className="[color-scheme:dark]"
                      value={previewDate}
                      onChange={(e) => setPreviewDate(e.target.value)}
                    />
                    <Button type="button" size="sm" variant="secondary" isLoading={previewLoading} onClick={runPreview}>
                      Preview
                    </Button>
                  </div>
                  {previewError && <Alert variant="error">{previewError}</Alert>}
                  {preview && (
                    <div className="rounded-md bg-background/60 p-3 text-sm">
                      {!preview.active ? (
                        <p className="text-text-muted">This program isn&apos;t active on {preview.date}.</p>
                      ) : preview.entries.length === 0 ? (
                        <p className="text-text-muted">Nothing planned on {preview.date}.</p>
                      ) : (
                        <ul className="flex flex-col gap-1.5">
                          {preview.entries.map((entry) => (
                            <li
                              key={entry.id}
                              className={cn("flex items-center gap-3 border-l-2 pl-2.5", PLANNING_TYPE_META[entry.type].bar)}
                            >
                              <span className="w-24 shrink-0 text-xs tabular-nums text-text-muted">
                                {entry.startTime || entry.endTime
                                  ? `${entry.startTime ?? "?"} – ${entry.endTime ?? "?"}`
                                  : "Any time"}
                              </span>
                              <span className="min-w-0 flex-1 truncate text-text-primary">{entry.title}</span>
                              <span className="text-xs text-text-muted">{PLANNING_ITEM_TYPE_LABEL[entry.type]}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </Block>

                <Block title="Place on one date" description="Adds the program's entries for that day to your planning.">
                  <div className="flex flex-wrap items-end gap-2">
                    <Input
                      aria-label="Date to place the program on"
                      type="date"
                      className="[color-scheme:dark]"
                      value={applyDate}
                      onChange={(e) => setApplyDate(e.target.value)}
                    />
                    <Button type="button" size="sm" isLoading={applySubmitting} onClick={runApply}>
                      Place on this date
                    </Button>
                  </div>
                  {applyError && <Alert variant="error">{applyError}</Alert>}
                </Block>

                <Block title="Place over a range" description="Adds the entries for every day between two dates, following the program's weeks.">
                  <div className="flex flex-wrap items-end gap-2">
                    <Input
                      label="From"
                      type="date"
                      className="[color-scheme:dark]"
                      value={rangeStart}
                      onChange={(e) => setRangeStart(e.target.value)}
                    />
                    <Input
                      label="To"
                      type="date"
                      className="[color-scheme:dark]"
                      value={rangeEnd}
                      onChange={(e) => setRangeEnd(e.target.value)}
                      error={rangeInvalid ? "Must be on or after the start." : undefined}
                    />
                    <Button type="button" size="sm" isLoading={generateSubmitting} disabled={rangeInvalid} onClick={runGenerate}>
                      Place over range
                    </Button>
                  </div>
                  {generateError && <Alert variant="error">{generateError}</Alert>}
                </Block>
              </div>
            )}
          </div>
        ) : null}
      </Modal>

      {program && (
        <WeekEditorModal
          isOpen={Boolean(weekEditor)}
          onClose={() => setWeekEditor(null)}
          onSubmit={handleWeekSubmit}
          weekIndex={weekEditor?.weekIndex ?? 0}
          initialDays={weekEditor?.initialDays}
          initialDay={weekEditor?.initialDay}
          isSubmitting={weekSubmitting}
          error={weekError}
        />
      )}

      <ConfirmDialog
        isOpen={deletingWeekIndex !== null}
        onClose={() => setDeletingWeekIndex(null)}
        onConfirm={confirmDeleteWeek}
        title="Delete this week?"
        description={`This removes week ${(deletingWeekIndex ?? 0) + 1} and everything planned in it. This can't be undone.`}
        confirmLabel="Delete"
        isLoading={weekDeleteSubmitting}
      />

      <ConfirmDialog
        isOpen={deleteProgramOpen}
        onClose={() => setDeleteProgramOpen(false)}
        onConfirm={confirmDeleteProgram}
        title="Delete this program?"
        description="This permanently deletes the program and all its weeks. Items already placed on your planning are not affected."
        confirmLabel="Delete"
        isLoading={deleteProgramSubmitting}
      />
    </>
  );
}
