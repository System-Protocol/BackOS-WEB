"use client";

import { useState } from "react";
import type { EnumDefinition } from "@/types";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

const VALUE_PATTERN = /^[A-Za-z][A-Za-z0-9_]*$/;

export function EnumFormModal({
  initial,
  isLocked,
  isSubmitting,
  onClose,
  onSubmit,
}: {
  initial: EnumDefinition | null;
  /** True once the platform has been generated: existing values can only be appended to. */
  isLocked: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (values: { name: string; values: string[] }) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [values, setValues] = useState<string[]>(initial?.values ?? []);
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);

  const lockedCount = isLocked ? (initial?.values.length ?? 0) : 0;

  const addValue = () => {
    const candidate = draft.trim();
    if (!candidate) return;
    if (!VALUE_PATTERN.test(candidate)) {
      setDraftError("Use only letters, digits and underscores, starting with a letter (e.g. IN_PROGRESS).");
      return;
    }
    if (values.includes(candidate)) {
      setDraftError("This value is already in the list.");
      return;
    }
    setValues((prev) => [...prev, candidate]);
    setDraft("");
    setDraftError(null);
  };

  const removeValue = (index: number) => {
    if (index < lockedCount) return; // locked (already-generated) values can't be removed
    setValues((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (values.length === 0) return;
    onSubmit({ name, values });
  };

  return (
    <Modal isOpen onClose={onClose} title={initial ? "Edit enum" : "New enum"}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} disabled={isLocked} autoFocus={!initial} />

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text-secondary">Values</span>

          {values.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {values.map((value, index) => (
                <li key={value}>
                  <Badge tone="neutral" className="flex items-center gap-1.5">
                    {value}
                    {index >= lockedCount && (
                      <button
                        type="button"
                        onClick={() => removeValue(index)}
                        aria-label={`Remove ${value}`}
                        className="text-text-muted hover:text-danger"
                      >
                        ✕
                      </button>
                    )}
                  </Badge>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-start gap-2">
            <Input
              aria-label="New value"
              placeholder="e.g. IN_PROGRESS"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setDraftError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addValue();
                }
              }}
              className="flex-1"
            />
            <Button type="button" variant="ghost" size="sm" onClick={addValue}>
              Add
            </Button>
          </div>
          {draftError && <p className="text-xs text-danger">{draftError}</p>}
          {isLocked && (
            <p className="text-xs text-warning">
              This platform has already been generated: the first {lockedCount} value{lockedCount === 1 ? "" : "s"} can&apos;t be
              renamed or removed - only new ones can be added.
            </p>
          )}
          {values.length === 0 && <p className="text-xs text-text-muted">Add at least one value.</p>}
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" isLoading={isSubmitting} disabled={values.length === 0 || !name.trim()}>
            {initial ? "Save" : "Create"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
