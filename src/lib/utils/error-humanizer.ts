/**
 * Turns backend/validation error strings into something a non-technical
 * person can read. Two safety nets:
 *  1. Known technical fragments are rewritten into plain English.
 *  2. If a message still looks non-human after cleanup (no spaces, looks
 *     like an identifier/enum/stack fragment), it's replaced entirely by a
 *     generic, honest fallback rather than shown as-is.
 */

const FIELD_NAME_OVERRIDES: Record<string, string> = {
  workEmail: "work email",
  personalEmail: "personal email",
  firstName: "first name",
  lastName: "last name",
  totpCode: "verification code",
  dueDate: "due date",
  startAt: "start date",
  endAt: "end date",
  targetDate: "target date",
  jwtSecret: "JWT secret",
  smtpHost: "SMTP host",
  smtpPort: "SMTP port",
  smtpUser: "SMTP username",
  smtpPassword: "SMTP password",
  fromEmail: "sender email",
};

function prettifyFieldName(field: string): string {
  if (FIELD_NAME_OVERRIDES[field]) return FIELD_NAME_OVERRIDES[field];
  const spaced = field.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return spaced;
}

// Rewrites common class-validator phrasing into full plain-English sentences.
function humanizeSingleMessage(raw: string): string {
  let msg = raw.trim();

  // "workEmail must be an email" -> "Work email must be a valid email address"
  msg = msg.replace(/^(\w+) must be an email$/i, (_m, field) => `${cap(prettifyFieldName(field))} must be a valid email address`);
  // "firstName should not be empty" -> "First name is required"
  msg = msg.replace(/^(\w+) should not be empty$/i, (_m, field) => `${cap(prettifyFieldName(field))} is required`);
  // "level must be a positive number" / generic "X must be a Y"
  msg = msg.replace(/^(\w+) must be/i, (_m, field) => `${cap(prettifyFieldName(field))} must be`);
  // "X must be longer than or equal to N characters"
  msg = msg.replace(/^(\w+) must be longer than or equal to (\d+) characters?$/i, (_m, field, n) => `${cap(prettifyFieldName(field))} must be at least ${n} characters`);
  msg = msg.replace(/^(\w+) must be shorter than or equal to (\d+) characters?$/i, (_m, field, n) => `${cap(prettifyFieldName(field))} must be at most ${n} characters`);

  return msg;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Heuristic: does this look like real, readable English rather than a code/enum leak?
function looksHuman(s: string): boolean {
  if (s.length < 3) return false;
  if (!/\s/.test(s) && s.length > 15) return false; // long single "word" -> suspicious
  if (/^[A-Z0-9_]+$/.test(s)) return false; // ALL_CAPS_ENUM
  if (/[{}<>[\]]/.test(s)) return false; // looks like JSON/code fragment
  return true;
}

export function humanizeErrorMessage(raw: string | string[] | undefined | null): string {
  if (!raw) return "Something went wrong. Please try again.";

  const parts = Array.isArray(raw) ? raw : [raw];
  const cleaned = parts
    .map((p) => humanizeSingleMessage(String(p)))
    .filter((p) => looksHuman(p));

  if (cleaned.length === 0) return "Something went wrong. Please try again.";

  const combined = cleaned.join(" ");
  return /[.!?]$/.test(combined) ? combined : `${combined}.`;
}
