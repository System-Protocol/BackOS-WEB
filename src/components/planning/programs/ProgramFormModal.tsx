"use client";

import { useMemo, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import type { CreateProgramPayload } from "@/lib/api/planning-programs";

const MAX_CYCLE_WEEKS = 52;

function listTimeZones(): string[] {
  const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
  return intl.supportedValuesOf?.("timeZone") ?? ["Europe/Paris", "UTC"];
}

function ProgramForm({
  onClose,
  onSubmit,
  isSubmitting,
  error,
}: {
  onClose: () => void;
  onSubmit: (payload: CreateProgramPayload) => void;
  isSubmitting: boolean;
  error?: string | null;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [cycleWeeks, setCycleWeeks] = useState("1");
  const [timezone, setTimezone] = useState("");
  const [touched, setTouched] = useState(false);
  const timeZones = useMemo(listTimeZones, []);

  const cycle = Number(cycleWeeks);
  const cycleValid = Number.isInteger(cycle) && cycle >= 1 && cycle <= MAX_CYCLE_WEEKS;

  const nameError = touched && !name.trim() ? "Give the program a name." : undefined;
  const cycleError = touched && !cycleValid ? `Enter a whole number between 1 and ${MAX_CYCLE_WEEKS}.` : undefined;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!name.trim() || !cycleValid) return;
    onSubmit({
      name: name.trim(),
      description: description.trim() || undefined,
      cycleWeeks: cycle,
      timezone: timezone || undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      {error && <Alert variant="error">{error}</Alert>}

      <Input
        label="Name"
        placeholder="e.g. Sport, Classes, Night shifts"
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={nameError}
        autoFocus
      />

      <Textarea
        label="Description"
        placeholder="What is this routine for? (optional)"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />

      <Input
        label="Repeat cycle (weeks)"
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_CYCLE_WEEKS}
        className="w-28"
        value={cycleWeeks}
        onChange={(e) => setCycleWeeks(e.target.value)}
        error={cycleError}
        hint="Use 1 for a routine that is the same every week. Use more for alternating patterns, such as week A / week B."
      />

      <details className="group rounded-md border border-border-subtle">
        <summary className="cursor-pointer select-none px-3.5 py-2.5 text-sm text-text-secondary hover:text-text-primary">
          Advanced
        </summary>
        <div className="border-t border-border-subtle p-3.5">
          <Select label="Time zone" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
            <option value="">Default</option>
            {timeZones.map((zone) => (
              <option key={zone} value={zone}>
                {zone}
              </option>
            ))}
          </Select>
        </div>
      </details>

      <p className="text-xs text-text-muted">Next, you&apos;ll add the weeks and fill in each day.</p>

      <div className="flex justify-end gap-2 border-t border-border-subtle pt-4">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" size="sm" isLoading={isSubmitting}>
          Create program
        </Button>
      </div>
    </form>
  );
}

/**
 * Modal for creating a new `PlanningProgram` (a reusable weekly template - e.g. "Sport"). It only
 * asks for the basics; weeks, days and entries are filled in afterwards from `ProgramDetailModal`,
 * which opens automatically once this succeeds.
 */
export function ProgramFormModal({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting,
  error,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateProgramPayload) => void;
  isSubmitting: boolean;
  error?: string | null;
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="New program" maxWidthClass="max-w-lg">
      <ProgramForm onClose={onClose} onSubmit={onSubmit} isSubmitting={isSubmitting} error={error} />
    </Modal>
  );
}
