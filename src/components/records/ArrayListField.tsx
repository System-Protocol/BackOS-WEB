"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { formatDateTime } from "@/lib/utils/format";

export type ArrayItemType = "text" | "number" | "url" | "datetime" | "boolean" | "json";

/**
 * Editor for an ARRAY field whose items are plain values (tags, scores, links, dates, flags,
 * JSON objects) - the counterpart of the single-value inputs of `DynamicFieldForm`. Items are
 * shown as removable chips; a new one is typed in the box below and added with the button or the
 * Enter key (Enter is intercepted so it adds an item instead of submitting the whole record form).
 *
 * Each item is checked before it joins the list with the same rule the generated backend applies
 * to every element (`{ each: true }` validators): a number must be numeric, a link must be a URL,
 * a JSON item must be an object, ...
 */
export function ArrayListField({
  label,
  itemType,
  value,
  onChange,
  error,
  hint,
}: {
  label: string;
  itemType: ArrayItemType;
  value: unknown[];
  onChange: (items: unknown[]) => void;
  error?: string;
  hint?: string;
}) {
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);

  const add = () => {
    const parsed = parseItem(itemType, draft);
    if (!parsed.ok) {
      setDraftError(parsed.message);
      return;
    }
    setDraftError(null);
    setDraft("");
    onChange([...value, parsed.value]);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    // Textareas (JSON) keep Enter for new lines - they add through the button only.
    if (e.key === "Enter" && itemType !== "json") {
      e.preventDefault();
      add();
    }
  };

  const control =
    itemType === "boolean" ? (
      <Select aria-label={`${label} - new item`} value={draft || "true"} onChange={(e) => setDraft(e.target.value)}>
        <option value="true">Yes</option>
        <option value="false">No</option>
      </Select>
    ) : itemType === "json" ? (
      <Textarea
        aria-label={`${label} - new item`}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder='{ "key": "value" }'
        className="font-mono text-xs"
      />
    ) : (
      <Input
        aria-label={`${label} - new item`}
        type={itemType === "number" ? "number" : itemType === "url" ? "url" : itemType === "datetime" ? "datetime-local" : "text"}
        placeholder={itemType === "url" ? "https://…" : itemType === "text" ? "Type a value, press Enter" : undefined}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
      />
    );

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-text-secondary">{label}</span>

      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={`${label} - ${value.length} item${value.length === 1 ? "" : "s"}`}>
          {value.map((item, index) => (
            <li
              key={`${index}-${String(displayItem(itemType, item))}`}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border-default bg-surface-raised px-2.5 py-0.5 text-xs text-text-primary"
            >
              <span className="truncate">{displayItem(itemType, item)}</span>
              <button
                type="button"
                onClick={() => onChange(value.filter((_, i) => i !== index))}
                aria-label={`Remove ${String(displayItem(itemType, item))}`}
                className="text-text-muted hover:text-danger"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-start gap-2">
        <div className="flex-1">{control}</div>
        <Button type="button" variant="ghost" size="sm" onClick={add} className="mt-1">
          Add
        </Button>
      </div>

      {hint && !error && !draftError && <p className="text-xs text-text-muted">{hint}</p>}
      {(draftError || error) && <p className="text-xs text-danger">{draftError ?? error}</p>}
    </div>
  );
}

type Parsed = { ok: true; value: unknown } | { ok: false; message: string };

/** Turns what was typed into the value stored in the list, or explains why it is not acceptable. */
export function parseItem(itemType: ArrayItemType, raw: string): Parsed {
  const text = raw.trim();

  if (itemType === "boolean") return { ok: true, value: (raw || "true") === "true" };
  if (text === "") return { ok: false, message: "Type a value first." };

  switch (itemType) {
    case "number": {
      const n = Number(text);
      return Number.isFinite(n) ? { ok: true, value: n } : { ok: false, message: "This isn't a valid number." };
    }
    case "url":
      try {
        new URL(text);
        return { ok: true, value: text };
      } catch {
        return { ok: false, message: "This isn't a valid URL (include https://)." };
      }
    case "datetime":
      return Number.isNaN(new Date(text).getTime())
        ? { ok: false, message: "This isn't a valid date." }
        : { ok: true, value: text };
    case "json":
      try {
        const parsed: unknown = JSON.parse(text);
        if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
          return { ok: false, message: "Each item must be a JSON object, e.g. { \"key\": \"value\" }." };
        }
        return { ok: true, value: parsed };
      } catch {
        return { ok: false, message: "This isn't valid JSON." };
      }
    default:
      return { ok: true, value: text };
  }
}

function displayItem(itemType: ArrayItemType, item: unknown): string {
  switch (itemType) {
    case "boolean":
      return item ? "Yes" : "No";
    case "datetime":
      return formatDateTime(String(item));
    case "json":
      return JSON.stringify(item);
    default:
      return String(item);
  }
}
