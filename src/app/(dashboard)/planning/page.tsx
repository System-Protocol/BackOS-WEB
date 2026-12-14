"use client";

import { useMemo, useState } from "react";
import { personalPlanningApi } from "@/lib/api";
import { useApiData, getErrorMessage } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { reschedulePayloadFor } from "@/lib/utils/date";
import { PageHeader } from "@/components/layout/PageHeader";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { PlanningEntryList } from "@/components/planning/PlanningEntryList";
import { CalendarView } from "@/components/planning/CalendarView";
import { PlanningEntryFormModal } from "@/components/planning/PlanningEntryFormModal";
import { PlanningEntryDetailModal } from "@/components/planning/PlanningEntryDetailModal";
import { PlanningToolbar, type PlanningView } from "@/components/planning/PlanningToolbar";
import { UpcomingAcrossPlatforms } from "@/components/planning/UpcomingAcrossPlatforms";
import { ProgramsSection } from "@/components/planning/programs/ProgramsSection";
import { personalPlanningProgramsApi } from "@/lib/api/planning-programs";
import type { PlanningEntry } from "@/types";
import { toUpdatePayload, type PlanningEntryPayload } from "@/lib/api/planning";

export default function PersonalPlanningPage() {
  const toast = useToast();
  const { data: entries, isLoading, error, refetch } = useApiData(() => personalPlanningApi.list(), []);

  const [view, setView] = useState<PlanningView>("calendar");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PlanningEntry | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [defaultDate, setDefaultDate] = useState<Date | null>(null);
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);

  // Derived from the list so the detail view always shows the latest data after a refetch.
  const viewing = useMemo(() => entries?.find((entry) => entry.id === viewingId) ?? null, [entries, viewingId]);

  const openForm = (entry: PlanningEntry | null, date: Date | null = null) => {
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
        await personalPlanningApi.update(editing.id, toUpdatePayload(payload));
        toast.push("Item updated.", "success");
      } else {
        await personalPlanningApi.create(payload);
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
      await personalPlanningApi.delete(viewing.id);
      await refetch();
      toast.push("Item deleted.", "success");
      setViewingId(null);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  const handleReschedule = async (entry: PlanningEntry, newDate: Date) => {
    setReschedulingId(entry.id);
    try {
      const payload = reschedulePayloadFor(entry.type, entry.startAt, entry.endAt, newDate);
      await personalPlanningApi.update(entry.id, payload);
      await refetch();
      toast.push("Item rescheduled.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setReschedulingId(null);
    }
  };

  // Only the very first load replaces the page with a spinner; later refetches keep the calendar
  // (and the month the person navigated to) in place.
  const isInitialLoading = isLoading && !entries;

  return (
    <div>
      <PageHeader title="My planning" description="Your private space. Only you can see these items." />

      <PlanningToolbar view={view} onViewChange={setView} onCreate={() => openForm(null)} />

      {view === "programs" ? (
        <ProgramsSection api={personalPlanningProgramsApi} canManage onEntriesGenerated={refetch} />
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
          <UpcomingAcrossPlatforms personalEntries={entries ?? []} />
          {view === "list" ? (
            <PlanningEntryList entries={entries ?? []} onSelect={(entry) => setViewingId(entry.id)} />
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
        canEdit
        onEdit={() => {
          if (!viewing) return;
          const target = viewing;
          setViewingId(null);
          openForm(target);
        }}
        onDelete={handleDelete}
      />
    </div>
  );
}
