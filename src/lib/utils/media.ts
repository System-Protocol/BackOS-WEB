import type { FieldType } from "@/types";

export type MediaKind = "image" | "video" | "file";

const VIDEO_EXTENSIONS = new Set(["mp4", "webm", "mov"]);
const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "gif", "webp"]);

/**
 * Tells what an uploaded file is from its URL alone. A `MEDIA` field (an "illustration" gallery
 * mixing images and videos) stores nothing but URLs - the generated backend names each stored
 * file `<uuid>.<extension>` - so the extension is what a UI uses to choose between `<img>` and
 * `<video>` when displaying one.
 */
export function mediaKindFromUrl(url: string): MediaKind {
  const extension = url.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  if (VIDEO_EXTENSIONS.has(extension)) return "video";
  if (IMAGE_EXTENSIONS.has(extension)) return "image";
  return "file";
}

/** Last path segment of a file URL, for showing a short label. */
export function fileNameFromUrl(url: string): string {
  return url.split("?")[0].split("/").pop() ?? url;
}

/**
 * Turns whatever a generated backend returned for a DATE field (an ISO string such as
 * `2026-01-02T00:00:00.000Z`) into the `YYYY-MM-DDTHH:mm` LOCAL time an
 * `<input type="datetime-local">` accepts - it silently shows nothing for the ISO form.
 * Empty / unparsable input gives an empty string.
 */
export function toDatetimeLocalValue(value: unknown): string {
  if (typeof value !== "string" || value === "") return "";
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Field types whose form control is an upload widget rather than a text box. */
export function isUploadFieldType(type: FieldType): type is "IMAGE" | "FILE" | "VIDEO" | "MEDIA" {
  return type === "IMAGE" || type === "FILE" || type === "VIDEO" || type === "MEDIA";
}
