"use client";

import { useState } from "react";
import { signInInternal, signOutInternal, GeneratedAuthError } from "@/lib/api/generated-auth";
import { useGeneratedSession } from "@/lib/hooks/useGeneratedSession";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardBody } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";

/**
 * Signs in (or out) of a generated platform's own "Auth & User" service as an INTERNAL account -
 * a completely separate system from the BackOS session (see `generated-auth.ts`'s header comment).
 * Rendered inline wherever a table's data needs that session: a protected table
 * (`entity.authProtectRead/Create/Update/Delete`), or a schedulable one whose unpublished records
 * only internal accounts may see.
 *
 * The sign-in is a single step: the BACKOS USERNAME plus the 6-digit code the person's
 * authenticator app shows right now - the same code they use to sign in to BackOS itself. (There is
 * no e-mail code here: that sign-in belongs to the platform's own visitors / customers, who are
 * "external" accounts with no administration rights and no place in this panel.)
 *
 * Two states: signed out (username + code) or signed in (shows the username, offers sign-out).
 * The session itself lives in `useGeneratedSession`, so this panel and the page around it always
 * agree - including when a session ends on its own (e.g. the person was removed from the platform).
 * `onAuthenticated` fires once a session is stored, so the calling page can re-fetch whatever it was
 * blocked from loading.
 */
export function GeneratedSessionPanel({
  platformSlug,
  onAuthenticated,
  description,
}: {
  platformSlug: string;
  /** Optional: the panel and `useGeneratedSession` already keep every consumer in sync on their own. */
  onAuthenticated?: () => void;
  /** Overrides the explanation shown above the form (why signing in is needed on this page). */
  description?: string;
}) {
  const { user } = useAuth();
  const session = useGeneratedSession(platformSlug);

  // Pre-filled with the BackOS username (for an internal account it is the same string). `null`
  // means "not edited yet": the default then follows the BackOS user, even if that user only
  // finishes loading after this panel first rendered.
  const [typedUsername, setTypedUsername] = useState<string | null>(null);
  const username = typedUsername ?? user?.username ?? "";
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await signInInternal(platformSlug, username, code);
      setCode("");
      onAuthenticated?.();
    } catch (err) {
      setCode("");
      setError(err instanceof GeneratedAuthError ? describeSignInError(err) : "Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await signOutInternal(platformSlug);
    setCode("");
    setError(null);
  };

  if (session) {
    return (
      <Card>
        <CardBody className="flex items-center justify-between gap-4">
          <p className="text-sm text-text-secondary">
            Signed in to this platform&apos;s backend as <span className="text-text-primary">{session.username}</span>.
          </p>
          <Button variant="ghost" size="sm" onClick={handleSignOut}>
            Sign out
          </Button>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardBody className="flex flex-col gap-4">
        <p className="text-sm text-text-secondary">
          {description ??
            "This data is protected by the generated backend's own sign-in (separate from your BackOS session). Sign in below to access it."}
        </p>

        {error && <Alert variant="error">{error}</Alert>}

        <form onSubmit={handleSignIn} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="BackOS username"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setTypedUsername(e.target.value)}
              mono
            />
            <Input
              label="Authenticator code"
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9 ]{6,7}"
              maxLength={7}
              placeholder="123456"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoFocus={username !== ""}
              mono
            />
          </div>
          <p className="text-xs text-text-muted">
            Enter the 6-digit code your authenticator app shows right now - the same one you use to sign in to BackOS.
          </p>
          <div className="flex justify-end">
            <Button type="submit" size="sm" isLoading={isSubmitting}>
              Sign in
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}

/** Friendlier wording for the answers the backend gives to an internal sign-in. */
function describeSignInError(err: GeneratedAuthError): string {
  if (err.status === 401) {
    return "Sign-in refused. Check your username and that the code is the current one (it changes every 30 seconds). After several wrong codes the account is locked for a few minutes.";
  }
  if (err.status === 404) {
    return "This backend doesn't offer the internal sign-in yet. Generate the platform again to update it.";
  }
  if (err.status === 503) {
    return "This platform's backend couldn't reach BackOS to check your code. Try again in a moment.";
  }
  return err.message;
}
