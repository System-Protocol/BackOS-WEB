import type { CurrentUserJwt } from "@/types";

/** Decodes a JWT payload WITHOUT verifying its signature — verification is the backend's job. */
export function decodeJwtPayload(token: string): CurrentUserJwt | null {
  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) return null;
    const normalized = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
    const json = decodeURIComponent(
      atob(padded)
        .split("")
        .map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))
        .join(""),
    );
    const parsed = JSON.parse(json);
    return {
      userId: parsed.sub ?? parsed.userId,
      email: parsed.email,
      permissions: parsed.permissions ?? [],
      scope: parsed.scope,
    };
  } catch {
    return null;
  }
}
