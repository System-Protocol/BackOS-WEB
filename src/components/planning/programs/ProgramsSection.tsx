"use client";

import { useState } from "react";
import { useApiData, getErrorMessage } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgramFormModal } from "./ProgramFormModal";
import { ProgramDetailModal } from "./ProgramDetailModal";
import { programStatus } from "./ScheduleControl";
import type { CreateProgramPayload, ProgramsApiSurface } from "@/lib/api/planning-programs";

/**
 * Recurring "programs" (reusable weekly templates - e.g. "Sport", "Classes") for a planning.
 * Works for both the personal planning and a platform's planning: the caller passes the right
 * `ProgramsApiSurface` (`personalPlanningProgramsApi` or `platformProgramsApiFor(platformId)`).
 */
export function ProgramsSection({
  api,
  canManage,
  onEntriesGenerated,
}: {
  api: ProgramsApiSurface;
  canManage: boolean;
  /** Called after a program's content is placed into the real planning (`apply`/`generate`). */
  onEntriesGenerated?: () => void;
}) {
  const toast = useToast();
  const { data: programs, isLoading, error, refetch } = useApiData(() => api.list(), [api]);

  const [formOpen, setFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [openProgramId, setOpenProgramId] = useState<string | null>(null);

  const handleCreate = async (payload: CreateProgramPayload) => {
    setFormError(null);
    setIsSubmitting(true);
    try {
      const created = await api.create(payload);
      await refetch();
      toast.push("Program created.", "success");
      setFormOpen(false);
      setOpenProgramId(created.id);
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openForm = () => {
    setFormError(null);
    setFormOpen(true);
  };

  const hasPrograms = Boolean(programs && programs.length > 0);

  return (
    <div>
      {hasPrograms && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-sm text-text-muted">Reusable weekly routines you can place on your planning.</p>
          {canManage && (
            <Button size="sm" onClick={openForm}>
              New program
            </Button>
          )}
        </div>
      )}

      {isLoading && !programs ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : error && !programs ? (
        <Alert variant="error">{error}</Alert>
      ) : !hasPrograms ? (
        <EmptyState
          title="No programs yet"
          description="A program is a weekly routine, such as a sport schedule or your classes. Build it once, then place it on your planning whenever you need it."
          action={
            canManage && (
              <Button size="sm" onClick={openForm}>
                Create a program
              </Button>
            )
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {programs!.map((program) => {
            const status = programStatus(program);
            const weekCount = program.weeks?.length ?? 0;
            return (
              <li key={program.id}>
                <button
                  type="button"
                  onClick={() => setOpenProgramId(program.id)}
                  className="flex h-full w-full cursor-pointer flex-col gap-3 rounded-lg border border-border-subtle bg-surface p-4 text-left transition-colors hover:border-border-default hover:bg-surface-hover"
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="truncate text-sm font-semibold text-text-primary">{program.name}</span>
                    <Badge tone={status.tone}>{status.label}</Badge>
                  </span>
                  <span className="line-clamp-2 min-h-8 text-xs text-text-muted">
                    {program.description || "No description."}
                  </span>
                  <span className="mt-auto border-t border-border-subtle pt-3 text-xs text-text-muted">
                    {weekCount === 0
                      ? "No content yet"
                      : `${weekCount} ${weekCount === 1 ? "week" : "weeks"} defined`}
                    {" · "}
                    repeats every {program.cycleWeeks} {program.cycleWeeks === 1 ? "week" : "weeks"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <ProgramFormModal isOpen={formOpen} onClose={() => setFormOpen(false)} onSubmit={handleCreate} isSubmitting={isSubmitting} error={formError} />

      <ProgramDetailModal
        programId={openProgramId}
        api={api}
        canManage={canManage}
        onClose={() => {
          setOpenProgramId(null);
          void refetch();
        }}
        onDeleted={() => {
          setOpenProgramId(null);
          void refetch();
        }}
        onEntriesGenerated={onEntriesGenerated}
      />
    </div>
  );
}
