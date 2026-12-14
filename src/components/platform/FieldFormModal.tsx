"use client";

import { useState } from "react";
import type { Field, FieldType } from "@/types";
import { enumDefinitionsApi } from "@/lib/api";
import { useApiData } from "@/lib/hooks/useApiData";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Checkbox } from "@/components/ui/Checkbox";
import { Button } from "@/components/ui/Button";
import Link from "next/link";

const FIELD_TYPES: FieldType[] = ["STRING", "TEXT", "NUMBER", "BOOLEAN", "DATE", "IMAGE", "VIDEO", "MEDIA", "FILE", "URL", "JSON", "ENUM"];

/** One-line explanation shown under the type picker, for the types that are not self-explanatory. */
const TYPE_HINT: Partial<Record<FieldType, string>> = {
  IMAGE: "An image (JPEG, PNG, GIF or WEBP), uploaded from the data panel.",
  VIDEO: "A video (MP4, WEBM or MOV), uploaded from the data panel.",
  MEDIA: 'An image OR a video. As a list, ideal for an "illustration" gallery mixing both.',
  FILE: "An image or a PDF document, uploaded from the data panel.",
  ENUM: "A choice from a fixed, reusable set of options - defined on the platform's Enums tab.",
};

export interface FieldFormValues {
  name: string;
  type: FieldType;
  required: boolean;
  unique: boolean;
  /** True when the field holds a LIST of values (tags, a gallery...) instead of one. */
  isArray: boolean;
  defaultValue: string;
  /** Required (and only meaningful) when `type === "ENUM"`: which EnumDefinition it uses. */
  enumDefinitionId?: string;
}

export function FieldFormModal({
  isOpen,
  onClose,
  onSubmit,
  initial,
  isSubmitting,
  typeLocked,
  platformId,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (values: FieldFormValues) => void;
  initial?: Field | null;
  isSubmitting: boolean;
  /** True once the platform has been generated: the type and the single/list setting can no longer change. */
  typeLocked?: boolean;
  /** Needed to offer the platform's enums when `type === "ENUM"`. */
  platformId: string;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [type, setType] = useState<FieldType>(initial?.type ?? "STRING");
  const [required, setRequired] = useState(initial?.required ?? false);
  const [unique, setUnique] = useState(initial?.unique ?? false);
  const [isArray, setIsArray] = useState(initial?.isArray ?? false);
  const [defaultValue, setDefaultValue] = useState(initial?.defaultValue ?? "");
  const [enumDefinitionId, setEnumDefinitionId] = useState(initial?.enumDefinitionId ?? "");

  const { data: enums } = useApiData(() => enumDefinitionsApi.list(platformId), [platformId]);
  const isEnum = type === "ENUM";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // A list can be neither unique nor have a default value (the backend refuses both); an ENUM
    // field can't have a default value either (see FieldsService.assertEnumFieldIsCoherent).
    onSubmit({
      name,
      type,
      required,
      unique: isArray ? false : unique,
      isArray,
      defaultValue: isArray || isEnum ? "" : defaultValue,
      enumDefinitionId: isEnum ? enumDefinitionId : undefined,
    });
  };

  const handleToggleArray = (checked: boolean) => {
    setIsArray(checked);
    if (checked) {
      setUnique(false);
      setDefaultValue("");
    }
  };

  const handleTypeChange = (nextType: FieldType) => {
    setType(nextType);
    if (nextType !== "ENUM") setEnumDefinitionId("");
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={initial ? "Edit field" : "New field"}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <Select label="Type" value={type} onChange={(e) => handleTypeChange(e.target.value as FieldType)} disabled={typeLocked}>
          {FIELD_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
        {TYPE_HINT[type] && <p className="-mt-2 text-xs text-text-muted">{TYPE_HINT[type]}</p>}

        {isEnum &&
          (!enums ? null : enums.length === 0 ? (
            <p className="-mt-2 text-xs text-warning">
              This platform has no enum yet.{" "}
              <Link href={`/platforms/${platformId}/enums`} className="underline">
                Create one first
              </Link>
              .
            </p>
          ) : (
            <Select
              label="Enum"
              required
              value={enumDefinitionId}
              onChange={(e) => setEnumDefinitionId(e.target.value)}
              disabled={typeLocked && Boolean(initial?.enumDefinitionId)}
            >
              <option value="">Select an enum…</option>
              {enums.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.values.join(", ")})
                </option>
              ))}
            </Select>
          ))}

        <Checkbox
          label="List of values"
          description={
            'The field holds several values instead of one - e.g. "tags" (a list of texts) or "illustration" (a list of images and videos).'
          }
          checked={isArray}
          onChange={(e) => handleToggleArray(e.target.checked)}
          disabled={typeLocked}
        />
        {typeLocked && (
          <p className="-mt-2 text-xs text-warning">
            Type and list setting locked: this platform has already been generated.
          </p>
        )}
        <Input
          label="Default value (optional)"
          value={defaultValue}
          onChange={(e) => setDefaultValue(e.target.value)}
          disabled={isArray || isEnum}
          hint={
            isArray
              ? "A list can't have a default value - it starts empty."
              : isEnum
                ? "An enum field can't have a default value."
                : undefined
          }
        />
        <div className="flex gap-6">
          <Checkbox
            label="Required"
            description={isArray ? "The list must contain at least one item." : undefined}
            checked={required}
            onChange={(e) => setRequired(e.target.checked)}
          />
          <Checkbox
            label="Unique"
            description={isArray ? "Not available for a list." : undefined}
            checked={isArray ? false : unique}
            onChange={(e) => setUnique(e.target.checked)}
            disabled={isArray}
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" isLoading={isSubmitting} disabled={isEnum && !enumDefinitionId}>
            {initial ? "Save" : "Create"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
