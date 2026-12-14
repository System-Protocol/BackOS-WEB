"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Checkbox } from "@/components/ui/Checkbox";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { FileUploadField, FileGalleryField } from "@/components/records/FileUploadField";
import { ArrayListField, type ArrayItemType } from "@/components/records/ArrayListField";
import { toCamelCase } from "@/lib/utils/case";
import { toDatetimeLocalValue } from "@/lib/utils/media";
import { displayLabelForRecord, type WritableRelationField } from "@/lib/utils/relations";
import { generatedRecordsApi } from "@/lib/api/generated-records";
import { useGeneratedSession } from "@/lib/hooks/useGeneratedSession";
import type { Field } from "@/types";

/**
 * Renders one form control per active (non-archived) field of an entity, driven entirely by
 * that entity's field metadata (type, required, unique), PLUS one control per writable relation
 * (see `computeWritableRelationFields` - a single-select for a scalar foreign key, a
 * multi-select for a many-to-many). This is what turns "we generated a `Projects` table with
 * `Title`, `Description`, `Published` fields and an `Author` relation" into an actual usable
 * form for adding/editing a project - without any platform-specific code.
 *
 * ARRAY fields (`field.isArray`) get a list control instead of a single input: a chip list for
 * plain values (tags, scores, links, dates...) and a multi-file gallery for uploads (an
 * "illustration" field of type MEDIA mixing images and videos). Their value is always an array.
 *
 * Field keys in `values` use the same camelCase-of-`column` convention the generated backend's
 * own DTOs use (see `toCamelCase`), so the object can be sent to `generatedRecordsApi` as-is.
 */
export function DynamicFieldForm({
  platformSlug,
  fields,
  relationFields = [],
  values,
  onChange,
  errors,
  authEnabled = true,
  schedulable = false,
}: {
  /** Needed so upload fields, and relation pickers, know which generated backend to talk to. */
  platformSlug: string;
  fields: Field[];
  /** From `computeWritableRelationFields(relations, entity.id)` - omit for entities with none. */
  relationFields?: WritableRelationField[];
  values: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
  errors?: Record<string, string>;
  /**
   * Whether the platform has the Auth & User service. When it does, uploading requires an internal
   * session on the generated backend; when it doesn't, uploads are open and need no sign-in.
   */
  authEnabled?: boolean;
  /** True for a schedulable table: adds the "Publish at" / "Unpublish at" availability window. */
  schedulable?: boolean;
}) {
  const activeFields = fields.filter((f) => !f.isArchived).sort((a, b) => a.order - b.order);

  return (
    <div className="flex flex-col gap-4">
      {activeFields.map((field) => {
        const key = toCamelCase(field.column);
        const value = values[key];
        const label = `${field.name}${field.required ? " *" : ""}`;
        const error = errors?.[key];

        if (field.isArray) {
          return (
            <ArrayFieldControl
              key={field.id}
              platformSlug={platformSlug}
              field={field}
              label={label}
              value={value}
              onChange={(items) => onChange(key, items)}
              error={error}
              requireSession={authEnabled}
            />
          );
        }

        switch (field.type) {
          case "TEXT":
            return (
              <Textarea
                key={field.id}
                label={label}
                required={field.required}
                value={(value as string) ?? ""}
                onChange={(e) => onChange(key, e.target.value)}
                error={error}
              />
            );
          case "NUMBER":
            return (
              <Input
                key={field.id}
                type="number"
                label={label}
                required={field.required}
                value={value === undefined || value === null ? "" : String(value)}
                onChange={(e) => onChange(key, e.target.value === "" ? undefined : Number(e.target.value))}
                error={error}
              />
            );
          case "BOOLEAN":
            return (
              <Checkbox
                key={field.id}
                label={field.name}
                checked={Boolean(value)}
                onChange={(e) => onChange(key, e.target.checked)}
              />
            );
          case "DATE":
            return (
              <Input
                key={field.id}
                type="datetime-local"
                label={label}
                required={field.required}
                // The backend returns ISO strings, which a datetime-local input silently shows as empty.
                value={toDatetimeLocalValue(value)}
                onChange={(e) => onChange(key, e.target.value)}
                error={error}
              />
            );
          case "URL":
            return (
              <Input
                key={field.id}
                type="url"
                label={label}
                required={field.required}
                placeholder="https://…"
                value={(value as string) ?? ""}
                onChange={(e) => onChange(key, e.target.value)}
                error={error}
              />
            );
          case "ENUM":
            return (
              <Select
                key={field.id}
                label={label}
                required={field.required}
                value={(value as string) ?? ""}
                onChange={(e) => onChange(key, e.target.value || undefined)}
                error={error}
              >
                <option value="">Select…</option>
                {(field.enumDefinition?.values ?? []).map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Select>
            );
          case "IMAGE":
          case "FILE":
          case "VIDEO":
          case "MEDIA":
            return (
              <FileUploadField
                key={field.id}
                platformSlug={platformSlug}
                kind={field.type}
                label={label}
                value={value as string | undefined}
                onChange={(url) => onChange(key, url)}
                error={error}
                requireSession={authEnabled}
              />
            );
          case "JSON":
            return (
              <Textarea
                key={field.id}
                label={`${label} (JSON)`}
                required={field.required}
                value={typeof value === "string" ? value : value ? JSON.stringify(value, null, 2) : ""}
                onChange={(e) => onChange(key, e.target.value)}
                error={error}
                className="font-mono text-xs"
              />
            );
          case "STRING":
          default:
            return (
              <Input
                key={field.id}
                label={label}
                required={field.required}
                value={(value as string) ?? ""}
                onChange={(e) => onChange(key, e.target.value)}
                error={error}
              />
            );
        }
      })}

      {schedulable && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            type="datetime-local"
            label="Publish at"
            hint="Empty = visible right away."
            value={toDatetimeLocalValue(values.publishAt)}
            onChange={(e) => onChange("publishAt", e.target.value === "" ? null : e.target.value)}
            error={errors?.publishAt}
          />
          <Input
            type="datetime-local"
            label="Unpublish at"
            hint="Empty = visible until you change it."
            value={toDatetimeLocalValue(values.unpublishAt)}
            onChange={(e) => onChange("unpublishAt", e.target.value === "" ? null : e.target.value)}
            error={errors?.unpublishAt}
          />
        </div>
      )}

      {relationFields.map((relationField) => (
        <RelationPickerField
          key={relationField.key}
          platformSlug={platformSlug}
          relationField={relationField}
          value={values[relationField.key]}
          onChange={(v) => onChange(relationField.key, v)}
          error={errors?.[relationField.key]}
        />
      ))}
    </div>
  );
}

/**
 * One ARRAY field: a gallery for uploads, a chip list for everything else.
 * The stored value is always an array (a missing / null one is treated as empty).
 */
function ArrayFieldControl({
  platformSlug,
  field,
  label,
  value,
  onChange,
  error,
  requireSession,
}: {
  platformSlug: string;
  field: Field;
  label: string;
  value: unknown;
  onChange: (items: unknown[]) => void;
  error?: string;
  requireSession: boolean;
}) {
  const items = Array.isArray(value) ? (value as unknown[]) : [];

  switch (field.type) {
    case "IMAGE":
    case "FILE":
    case "VIDEO":
    case "MEDIA":
      return (
        <FileGalleryField
          platformSlug={platformSlug}
          kind={field.type}
          label={label}
          value={items.map(String)}
          onChange={onChange}
          error={error}
          requireSession={requireSession}
        />
      );
    case "ENUM":
      return <EnumCheckboxList label={label} options={field.enumDefinition?.values ?? []} value={items.map(String)} onChange={onChange} error={error} />;
    default:
      return <ArrayListField label={label} itemType={ARRAY_ITEM_TYPE[field.type] ?? "text"} value={items} onChange={onChange} error={error} />;
  }
}

/** ARRAY-of-ENUM control: a checkbox per allowed value (a closed set, unlike ArrayListField's free-typed chips). */
function EnumCheckboxList({
  label,
  options,
  value,
  onChange,
  error,
}: {
  label: string;
  options: string[];
  value: string[];
  onChange: (items: string[]) => void;
  error?: string;
}) {
  const toggle = (option: string, checked: boolean) => {
    onChange(checked ? [...value, option] : value.filter((v) => v !== option));
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-text-secondary">{label}</span>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        {options.map((option) => (
          <Checkbox key={option} label={option} checked={value.includes(option)} onChange={(e) => toggle(option, e.target.checked)} />
        ))}
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

const ARRAY_ITEM_TYPE: Partial<Record<Field["type"], ArrayItemType>> = {
  NUMBER: "number",
  BOOLEAN: "boolean",
  DATE: "datetime",
  URL: "url",
  JSON: "json",
};

/**
 * A single relation form control: fetches the target entity's own records (through the same
 * generated-backend gateway as everything else on this form) and renders them as options -
 * single-select for a scalar foreign key, multi-select for a many-to-many. Isolated into its
 * own component so each relation field manages its own fetch/loading state independently.
 */
function RelationPickerField({
  platformSlug,
  relationField,
  value,
  onChange,
  error,
}: {
  platformSlug: string;
  relationField: WritableRelationField;
  value: unknown;
  onChange: (value: unknown) => void;
  error?: string;
}) {
  const [options, setOptions] = useState<Record<string, unknown>[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  // Signing in (or out) changes what the backend returns for a schedulable target, so reload then.
  const isSignedIn = Boolean(useGeneratedSession(platformSlug));

  useEffect(() => {
    let cancelled = false;
    setOptions(null);
    setLoadError(false);
    generatedRecordsApi
      // A schedulable target may hold records that are not published right now; the person linking
      // to one from this administration panel should see all of them. (Only honoured with an
      // internal session - without one, the published records alone come back.)
      .list(platformSlug, relationField.targetEntity.tableName, {
        includeUnpublished: relationField.targetEntity.isSchedulable,
      })
      .then((records) => {
        if (!cancelled) setOptions(records);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platformSlug, relationField.targetEntity.tableName, isSignedIn]);

  const label = `${relationField.label}${relationField.required ? " *" : ""}`;

  if (loadError) {
    return (
      <p className="text-xs text-danger">
        Couldn&apos;t load options for &quot;{relationField.label}&quot; ({relationField.targetEntity.name}).
      </p>
    );
  }

  if (!options) {
    return (
      <div className="flex items-center gap-2 text-xs text-text-muted">
        <Spinner size={16} /> Loading {relationField.targetEntity.name.toLowerCase()}…
      </div>
    );
  }

  if (relationField.multiple) {
    const selected = new Set(Array.isArray(value) ? (value as string[]) : []);
    return (
      <Select
        label={`${label} (hold Ctrl/Cmd to select multiple)`}
        multiple
        required={relationField.required}
        error={error}
        value={Array.from(selected)}
        onChange={(e) => onChange(Array.from(e.target.selectedOptions).map((o) => o.value))}
      >
        {options.map((option) => (
          <option key={String(option.id)} value={String(option.id)}>
            {displayLabelForRecord(option)}
          </option>
        ))}
      </Select>
    );
  }

  return (
    <Select
      label={label}
      required={relationField.required}
      error={error}
      value={(value as string) ?? ""}
      onChange={(e) => onChange(e.target.value || undefined)}
    >
      <option value="">{relationField.required ? "Choose…" : "None"}</option>
      {options.map((option) => (
        <option key={String(option.id)} value={String(option.id)}>
          {displayLabelForRecord(option)}
        </option>
      ))}
    </Select>
  );
}
