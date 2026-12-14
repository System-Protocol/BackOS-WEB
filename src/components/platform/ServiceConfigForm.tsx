"use client";

import { useState } from "react";
import type { ServiceBlueprint } from "@/types";
import { Input } from "@/components/ui/Input";
import { Checkbox } from "@/components/ui/Checkbox";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";

type FormValue = string | boolean;

/**
 * Renders the configuration form of a service straight from its blueprint. Each field is drawn
 * according to its `type`: a text box by default (masked when `secret`), a toggle for `boolean`
 * (e.g. "Ouvrir aussi ce service aux utilisateurs externes ?"), a numeric box for `number`. The
 * values are sent back typed - a toggle gives a real `true` / `false`, not the text "true".
 *
 * Saving REPLACES the service's configuration, so every required field - secrets included - has to
 * be filled in again when editing an already active service: secrets are never sent back to the
 * browser.
 */
export function ServiceConfigForm({
  blueprint,
  initialConfig,
  onSubmit,
  onCancel,
  isSubmitting,
  error,
}: {
  blueprint: ServiceBlueprint;
  initialConfig?: Record<string, unknown>;
  onSubmit: (config: Record<string, unknown>) => void;
  onCancel: () => void;
  isSubmitting: boolean;
  error?: string | null;
}) {
  const isEditing = initialConfig !== undefined;

  const [values, setValues] = useState<Record<string, FormValue>>(() => {
    const initial: Record<string, FormValue> = {};
    for (const field of blueprint.configFields) {
      const stored = initialConfig?.[field.key];
      initial[field.key] =
        field.type === "boolean" ? stored === true || stored === "true" : String(stored ?? "");
    }
    return initial;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(values);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error && <Alert variant="error">{error}</Alert>}
      <p className="text-sm text-text-muted">{blueprint.description}</p>
      {blueprint.configFields.length === 0 ? (
        <p className="text-sm text-text-muted">This service requires no configuration.</p>
      ) : (
        blueprint.configFields.map((field) => {
          if (field.type === "boolean") {
            return (
              <Checkbox
                key={field.key}
                label={field.label}
                description={field.description}
                checked={values[field.key] === true}
                onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.checked }))}
              />
            );
          }
          return (
            <Input
              key={field.key}
              label={field.label + (field.required ? " *" : "")}
              type={field.secret ? "password" : field.type === "number" ? "number" : "text"}
              required={field.required}
              placeholder={field.placeholder}
              hint={
                field.description ??
                (isEditing && field.secret && field.required ? "Secrets are never shown - enter it again to save." : undefined)
              }
              value={String(values[field.key] ?? "")}
              onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
              mono
            />
          );
        })
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" isLoading={isSubmitting}>
          Save
        </Button>
      </div>
    </form>
  );
}
