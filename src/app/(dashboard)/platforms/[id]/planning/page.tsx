"use client";

import { useMemo, useState } from "react";
import { platformPlanningApi } from "@/lib/api";
import { usePlatformDetail } from "@/lib/platform/PlatformDetailContext";
import { useApiData, getErrorMessage } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { reschedulePayloadFor } from "@/lib/utils/date";
import { Checkbox } from "@/components/ui/Checkbox";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { PlanningEntryList } from "@/components/planning/PlanningEntryList";
import { CalendarView } from "@/components/planning/CalendarView";
import { PlanningEntryFormModal } from "@/components/planning/PlanningEntryFormModal";
import { PlanningEntryDetailModal, type EntryAssignment } from "@/components/planning/PlanningEntryDetailModal";
import { PlanningResponsibleBar } from "@/components/planning/PlanningResponsibleBar";
import { PlanningToolbar, type PlanningView } from "@/components/planning/PlanningToolbar";
import { ProgramsSection } from "@/components/planning/programs/ProgramsSection";
import { platformProgramsApiFor } from "@/lib/api/planning-programs";
import type { PlanningEntry } from "@/types";
import { toUpdatePayload, type PlanningEntryPayload } from "@/lib/api/planning";

export default function PlatformPlanningPage() {
  const { platform, members, canManagePlanning } = usePlatformDetail();
  const toast = useToast();
  const [assignedToMe, setAssignedToMe] = useState(false);
  const [view, setView] = useState<PlanningView>("calendar");
  const programsApi = useMemo(() => platformProgramsApiFor(platform.id), [platform.id]);

  const { data: entries, isLoading, error, refetch } = useApiData(
    () => platformPlanningApi.list(platform.id, assignedToMe),
    [platform.id, assignedToMe],
  );

  const { data: responsible, refetch: refetchResponsible } = useApiData(
    () => platformPlanningApi.getResponsible(platform.id),
    [platform.id],
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PlanningEntry | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [defaultDate, setDefaultDate] = useState<Date | null>(null);
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);

  // Derived from the list so assignee changes show up in the open detail view right away.
  const viewing = useMemo(() => entries?.find((entry) => entry.id === viewingId) ?? null, [entries, viewingId]);

  const openForm = (entry: PlanningEntry | null, date: Date | null = null) => {
    if (!canManagePlanning) return;
    setFormError(null);
    setEditing(entry);
    setDefaultDate(date);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    setDefaultDate(null);
  };

  const handleSubmit = async (payload: PlanningEntryPayload) => {
    setFormError(null);
    setIsSubmitting(true);
    try {
      if (editing) {
        await platformPlanningApi.update(platform.id, editing.id, toUpdatePayload(payload));
        toast.push("Item updated.", "success");
      } else {
        await platformPlanningApi.create(platform.id, payload);
        toast.push("Item created.", "success");
      }
      await refetch();
      closeForm();
      setViewingId(null);
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!viewing) return;
    try {
      await platformPlanningApi.delete(platform.id, viewing.id);
      await refetch();
      toast.push("Item deleted.", "success");
      setViewingId(null);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  const handleReschedule = async (entry: PlanningEntry, newDate: Date) => {
    if (!canManagePlanning) return;
    setReschedulingId(entry.id);
    try {
      const payload = reschedulePayloadFor(entry.type, entry.startAt, entry.endAt, newDate);
      await platformPlanningApi.update(platform.id, entry.id, payload);
      await refetch();
      toast.push("Item rescheduled.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setReschedulingId(null);
    }
  };

  const assignment: EntryAssignment | undefined = viewing
    ? {
        members,
        canManage: canManagePlanning,
        onAdd: async (userId) => {
          try {
            await platformPlanningApi.addAssignee(platform.id, viewing.id, userId);
            await refetch();
            toast.push("Assignee added.", "success");
          } catch (err) {
            toast.push(getErrorMessage(err), "error");
          }
        },
        onRemove: async (userId) => {
          try {
            await platformPlanningApi.removeAssignee(platform.id, viewing.id, userId);
            await refetch();
            toast.push("Assignee removed.", "success");
          } catch (err) {
            toast.push(getErrorMessage(err), "error");
          }
        },
      }
    : undefined;

  // Only the very first load replaces the page with a spinner; later refetches keep the calendar
  // (and the month the person navigated to) in place.
  const isInitialLoading = isLoading && !entries;

  return (
    <div>
      <PlanningResponsibleBar
        platformId={platform.id}
        responsible={responsible?.responsible ?? null}
        members={members}
        canManage={canManagePlanning}
        onReassigned={refetchResponsible}
      />

      <PlanningToolbar view={view} onViewChange={setView} onCreate={canManagePlanning ? () => openForm(null) : undefined}>
        {view !== "programs" && (
          <Checkbox label="Assigned to me" checked={assignedToMe} onChange={(e) => setAssignedToMe(e.target.checked)} />
        )}
      </PlanningToolbar>

      {view === "programs" ? (
        <ProgramsSection api={programsApi} canManage={canManagePlanning} onEntriesGenerated={refetch} />
      ) : isInitialLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : error && !entries ? (
        <Alert variant="error">{error}</Alert>
      ) : (
        <>
          {error && (
            <Alert variant="error" className="mb-4">
              {error}
            </Alert>
          )}
          {view === "list" ? (
            <PlanningEntryList entries={entries ?? []} onSelect={(entry) => setViewingId(entry.id)} showAssignees />
          ) : (
            <CalendarView
              entries={entries ?? []}
              onSelect={(entry) => setViewingId(entry.id)}
              onCreateAt={(date) => openForm(null, date)}
              onReschedule={handleReschedule}
              reschedulingId={reschedulingId}
            />
          )}
        </>
      )}

      <PlanningEntryFormModal
        isOpen={formOpen}
        onClose={closeForm}
        onSubmit={handleSubmit}
        initial={editing}
        defaultDate={defaultDate}
        isSubmitting={isSubmitting}
        error={formError}
      />

      <PlanningEntryDetailModal
        entry={viewing}
        onClose={() => setViewingId(null)}
        canEdit={canManagePlanning}
        onEdit={() => {
          if (!viewing) return;
          const target = viewing;
          setViewingId(null);
          openForm(target);
        }}
        onDelete={handleDelete}
        assignment={assignment}
      />
    </div>
  );
}
