"use client";

import { useEffect, useState } from "react";
import { platformServicesApi } from "@/lib/api";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import type { FieldType, ProfileFieldInput } from "@/types";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Checkbox } from "@/components/ui/Checkbox";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";

const FIELD_TYPES: FieldType[] = ["STRING", "TEXT", "NUMBER", "BOOLEAN", "DATE", "IMAGE", "VIDEO", "MEDIA", "FILE", "URL", "JSON"];
const MAX_PROFILE_FIELDS = 30;

interface Row extends ProfileFieldInput {
  /** Stable React key. */
  rowId: number;
  /** Present on a field that is already saved: its name (which its column comes from) can't change. */
  column?: string;
}

/**
 * Defines the PROFILE that EXTERNAL users of the platform's generated backend fill in after signing
 * up ("Auth & User" service, with external users enabled). An external account itself only needs a
 * last name, a first name and an e-mail; everything here comes on top, filled in progressively by the
 * visitor / customer from their own profile page.
 *
 * Saving REPLACES the whole definition and reaches the generated backend at the next generation:
 *   - a REQUIRED field never blocks sign-up - it only marks the profile "incomplete" until filled in;
 *   - a field already saved can't be renamed (its name is what its database column comes from - a
 *     rename would silently create a new, empty column and drop the old one): remove it and add a new one;
 *   - once the platform is generated, an existing field's type and list setting are locked too;
 *   - removing a field drops its column, and the data in it, at the next generation.
 */
export function ProfileFieldsModal({
  platformId,
  isLocked,
  onClose,
  onSaved,
}: {
  platformId: string;
  /** True once the platform has been generated (status ACTIVE / GENERATING). */
  isLocked: boolean;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [externalEnabled, setExternalEnabled] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [nextId, setNextId] = useState(1);

  useEffect(() => {
    let cancelled = false;
    platformServicesApi
      .getProfileFields(platformId)
      .then((state) => {
        if (cancelled) return;
        setExternalEnabled(state.externalUsersEnabled);
        setRows(state.fields.map((f, index) => ({ ...f, rowId: -(index + 1) })));
      })
      .catch((err) => {
        if (!cancelled) setLoadError(getErrorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [platformId]);

  const update = (rowId: number, patch: Partial<Row>) =>
    setRows((current) => (current ?? []).map((row) => (row.rowId === rowId ? { ...row, ...patch } : row)));

  const addRow = () => {
    setRows((current) => [...(current ?? []), { rowId: nextId, name: "", type: "STRING", required: false, isArray: false }]);
    setNextId((n) => n + 1);
  };

  const removeRow = (rowId: number) => setRows((current) => (current ?? []).filter((row) => row.rowId !== rowId));

  /** Returns a message when the list can't be saved yet, else null. */
  const validate = (list: Row[]): string | null => {
    const seen = new Set<string>();
    for (const row of list) {
      const name = row.name.trim();
      if (!name) return "Every field needs a name.";
      if (seen.has(name.toLowerCase())) return `Two fields are called "${name}" - names must be different.`;
      seen.add(name.toLowerCase());
    }
    return null;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rows) return;
    const problem = validate(rows);
    if (problem) {
      setSaveError(problem);
      return;
    }
    setSaveError(null);
    setIsSaving(true);
    try {
      const result = await platformServicesApi.setProfileFields(
        platformId,
        rows.map(({ name, type, required, isArray }) => ({ name: name.trim(), type, required, isArray })),
      );
      toast.push(result.message, "success");
      onSaved?.();
      onClose();
    } catch (err) {
      setSaveError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Profile of external users" maxWidthClass="max-w-2xl">
      {loadError ? (
        <Alert variant="error">{loadError}</Alert>
      ) : rows === null ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : (
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <p className="text-sm text-text-muted">
            External users (your platform&apos;s visitors and customers) sign up with just a last name, a first name and
            an e-mail. Define here the extra information they can fill in afterwards on their profile. Changes reach
            the backend at the next generation.
          </p>

          {!externalEnabled && (
            <Alert variant="warning">
              External users are switched off on the Auth &amp; User service. These fields are saved but only take
              effect once you enable it.
            </Alert>
          )}
          {saveError && <Alert variant="error">{saveError}</Alert>}

          {rows.length === 0 ? (
            <p className="text-sm text-text-muted">No profile field yet - external users will only have their name and e-mail.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {rows.map((row) => {
                const isSaved = row.column !== undefined;
                const shapeLocked = isSaved && isLocked;
                return (
                  <li key={row.rowId} className="flex flex-col gap-3 rounded-md border border-border-subtle p-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Input
                        label="Name"
                        value={row.name}
                        onChange={(e) => update(row.rowId, { name: e.target.value })}
                        disabled={isSaved}
                        hint={isSaved ? "Can't be renamed - remove it and add a new one." : undefined}
                        maxLength={60}
                      />
                      <Select
                        label="Type"
                        value={row.type}
                        onChange={(e) => update(row.rowId, { type: e.target.value as FieldType })}
                        disabled={shapeLocked}
                      >
                        {FIELD_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-5">
                        <Checkbox
                          label="Required"
                          description="Marks the profile incomplete until filled"
                          checked={row.required}
                          onChange={(e) => update(row.rowId, { required: e.target.checked })}
                        />
                        <Checkbox
                          label="List of values"
                          checked={row.isArray}
                          onChange={(e) => update(row.rowId, { isArray: e.target.checked })}
                          disabled={shapeLocked}
                        />
                      </div>
                      <Button type="button" variant="ghost" size="sm" onClick={() => removeRow(row.rowId)}>
                        <span className="text-red-400">Remove</span>
                      </Button>
                    </div>
                    {shapeLocked && (
                      <p className="text-xs text-warning">
                        Type and list setting locked: this platform has already been generated. To change it, remove
                        this field and add a new one with a different name.
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="flex items-center justify-between gap-3">
            <Button type="button" variant="secondary" size="sm" onClick={addRow} disabled={rows.length >= MAX_PROFILE_FIELDS}>
              Add a field
            </Button>
            <span className="text-xs text-text-muted">
              {rows.length} / {MAX_PROFILE_FIELDS}
            </span>
          </div>

          <p className="text-xs text-text-muted">
            Removing a field deletes its column - and the data external users entered in it - at the next generation.
          </p>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isSaving}>
              Save profile fields
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
