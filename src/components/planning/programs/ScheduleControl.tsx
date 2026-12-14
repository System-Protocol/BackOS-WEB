"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { formatDate } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { PlanningProgram, ProgramActivationMode } from "@/types";
import type { ScheduleProgramPayload } from "@/lib/api/planning-programs";

type StatusTone = "neutral" | "success" | "warning" | "accent";

/**
 * Human-readable summary of a program's activation state, mirroring the schedule/active state
 * machine documented on `PlanningProgram` in `schema.prisma`. Also used by the programs list.
 */
export function programStatus(
  program: Pick<PlanningProgram, "schedule" | "active" | "startDate" | "endDate">,
): { label: string; tone: StatusTone } {
  if (!program.schedule && !program.active) return { label: "Off", tone: "neutral" };
  if (!program.schedule && program.active) return { label: "Repeating", tone: "success" };
  if (program.schedule && !program.active) return { label: `Starts ${formatDate(program.startDate)}`, tone: "warning" };
  return { label: program.endDate ? `Running until ${formatDate(program.endDate)}` : "Running", tone: "accent" };
}

const MODES: { value: ProgramActivationMode; title: string; description: string }[] = [
  { value: "OFF", title: "Off", description: "Not active. Nothing repeats." },
  { value: "CONTINUOUS", title: "Repeat indefinitely", description: "Active right away and repeats until you turn it off." },
  { value: "SCHEDULED", title: "Between two dates", description: "Active from a start date, with an optional end date." },
];

export function ScheduleControl({
  program,
  onSubmit,
  isSubmitting,
  error,
}: {
  program: PlanningProgram;
  onSubmit: (payload: ScheduleProgramPayload) => void;
  isSubmitting: boolean;
  error?: string | null;
}) {
  const [mode, setMode] = useState<ProgramActivationMode>(program.schedule ? "SCHEDULED" : program.active ? "CONTINUOUS" : "OFF");
  const [startDate, setStartDate] = useState(program.startDate?.slice(0, 10) ?? "");
  const [endDate, setEndDate] = useState(program.endDate?.slice(0, 10) ?? "");

  const status = programStatus(program);
  const rangeInvalid = mode === "SCHEDULED" && Boolean(startDate) && Boolean(endDate) && endDate < startDate;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (rangeInvalid) return;
    onSubmit({
      mode,
      startDate: mode === "SCHEDULED" ? startDate : undefined,
      endDate: mode === "SCHEDULED" && endDate ? endDate : undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex items-center gap-2 text-sm text-text-secondary">
        Current status <Badge tone={status.tone}>{status.label}</Badge>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <div role="radiogroup" aria-label="Activation mode" className="flex flex-col gap-2">
        {MODES.map((option) => {
          const selected = option.value === mode;
          return (
            <label
              key={option.value}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-md border px-3.5 py-3 transition-colors",
                selected ? "border-accent bg-accent/10" : "border-border-default bg-surface hover:border-text-muted",
              )}
            >
              <input
                type="radio"
                name="program-activation-mode"
                value={option.value}
                checked={selected}
                onChange={() => setMode(option.value)}
                className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-accent"
              />
              <span className="flex flex-col">
                <span className="text-sm font-medium text-text-primary">{option.title}</span>
                <span className="text-xs text-text-muted">{option.description}</span>
              </span>
            </label>
          );
        })}
      </div>

      {mode === "SCHEDULED" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Start date"
            type="date"
            className="[color-scheme:dark]"
            required
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            label="End date (optional)"
            type="date"
            className="[color-scheme:dark]"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            error={rangeInvalid ? "The end date can't be before the start date." : undefined}
          />
        </div>
      )}

      <div className="flex justify-end">
        <Button type="submit" size="sm" isLoading={isSubmitting} disabled={(mode === "SCHEDULED" && !startDate) || rangeInvalid}>
          Save activation
        </Button>
      </div>
    </form>
  );
}
