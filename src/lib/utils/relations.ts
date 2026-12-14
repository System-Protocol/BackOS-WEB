import type { Entity, Relation } from "@/types";

export interface WritableRelationField {
  /** Payload key - `"authorId"` for a single FK, `"tagIds"` for a many-to-many. */
  key: string;
  /** Human label derived from the relation's field name (not the target entity's name). */
  label: string;
  targetEntity: Entity;
  required: boolean;
  multiple: boolean;
}

/**
 * Computes which of a platform's relations are writable FROM the given entity's own create/
 * update form, and under what payload key. This mirrors
 * `CrudGeneratorService.buildRelationDtoFields()` on the backend exactly - it MUST stay in sync
 * with it, since this decides what the form asks for and that decides what the generated
 * backend's real `CreateXxxDto`/`UpdateXxxDto` will accept:
 *
 *   - ONE_TO_ONE: only the side holding the scalar FK (`entityA`) is writable, and it is
 *     ALWAYS required on create - never optional, regardless of whether the relation itself is
 *     nullable in the schema (see `crud-generator.service.ts`'s `buildRelationDtoFields()`:
 *     `isOptional = forceOptional`, and `forceOptional` is `false` for the create path,
 *     unconditionally).
 *   - ONE_TO_MANY: only the "many" side (`entityB`) is writable (the scalar FK lives there);
 *     the "one" side (`entityA`) is a read-only computed list, never a form field.
 *   - MANY_TO_MANY: writable from BOTH sides via `<fieldName>Ids`, always optional.
 *
 * See `src/common/utils/relation-metadata.util.ts` on the backend for the authoritative version
 * of this A/B-side logic.
 */
export function computeWritableRelationFields(relations: Relation[], entityId: string): WritableRelationField[] {
  const fields: WritableRelationField[] = [];

  for (const relation of relations) {
    const isA = relation.entityAId === entityId;
    const isB = relation.entityBId === entityId;
    if (!isA && !isB) continue;

    if (relation.type === "MANY_TO_MANY") {
      const fieldName = isA ? relation.fieldNameOnA : relation.fieldNameOnB;
      const targetEntity = isA ? relation.entityB : relation.entityA;
      fields.push({ key: `${fieldName}Ids`, label: fieldName, targetEntity, required: false, multiple: true });
      continue;
    }

    if (relation.type === "ONE_TO_ONE" && isA) {
      fields.push({
        key: `${relation.fieldNameOnA}Id`,
        label: relation.fieldNameOnA,
        targetEntity: relation.entityB,
        required: true,
        multiple: false,
      });
      continue;
    }

    if (relation.type === "ONE_TO_MANY" && isB) {
      fields.push({
        key: `${relation.fieldNameOnB}Id`,
        label: relation.fieldNameOnB,
        targetEntity: relation.entityA,
        required: true,
        multiple: false,
      });
      continue;
    }

    // ONE_TO_ONE as B, or ONE_TO_MANY as A: the virtual/computed side - the backend generates
    // no writable DTO field for it at all, so this form must not offer one either.
  }

  return fields;
}

/** Best-effort human label for a related record in a picker, without an extra metadata fetch:
 *  tries the common "display" field names in order, falls back to the raw id. */
export function displayLabelForRecord(record: Record<string, unknown>): string {
  const candidates = ["name", "title", "label", "email", "workEmail"];
  for (const key of candidates) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return String(record.id ?? "—");
}
