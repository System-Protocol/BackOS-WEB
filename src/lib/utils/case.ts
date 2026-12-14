/**
 * Converts a column/identifier name to camelCase, mirroring the `toCamelCase()` helper used by
 * the backend's `crud-generator.service.ts` when it names DTO properties from `field.column`.
 * Request/response payloads for a generated entity's CRUD endpoints use this exact casing, so
 * the records UI must build/read payload keys the same way to match field metadata correctly.
 *
 * @example toCamelCase("due_date") // "dueDate"
 * @example toCamelCase("project-title") // "projectTitle"
 */
export function toCamelCase(input: string): string {
  return input
    .trim()
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((word, index) =>
      index === 0
        ? word.charAt(0).toLowerCase() + word.slice(1)
        : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
    )
    .join("");
}
