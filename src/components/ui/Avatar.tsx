"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils/cn";
import { initialsOf } from "@/lib/utils/format";
import { usersApi } from "@/lib/api/users";

/**
 * A user's avatar: their uploaded photo when they have one, initials otherwise. Passing `userId`
 * is what triggers loading the photo (an authenticated request - see `apiClient.fetchBlob`, since
 * a plain `<img src>` can't carry the Bearer token); omit it to always show initials, e.g. for a
 * user row rendered before the id is known.
 *
 * The photo is fetched as a Blob and turned into an object URL, which MUST be revoked when it's
 * no longer needed (unmount, `userId` change, or a fresh upload elsewhere invalidating it) -
 * otherwise the browser leaks memory a little on every avatar shown. Handled internally.
 */
export function Avatar({
  firstName,
  lastName,
  userId,
  size = 32,
  className,
  onClick,
}: {
  firstName: string;
  lastName: string;
  /** When provided, the user's uploaded photo is loaded and shown instead of initials. */
  userId?: string;
  size?: number;
  className?: string;
  /** Makes the avatar clickable (e.g. to preview the full photo) - see `AvatarPreviewButton`. */
  onClick?: () => void;
}) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    // Any previous object URL belongs to the PREVIOUS userId - release it before (maybe) creating
    // a new one, whether or not this user turns out to have a photo.
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setPhotoUrl(null);

    if (!userId) return;

    usersApi
      .getAvatarBlob(userId)
      .then((blob) => {
        if (cancelled || !blob) return;
        const url = URL.createObjectURL(blob);
        objectUrlRef.current = url;
        setPhotoUrl(url);
      })
      .catch(() => {
        // No photo, or a transient error: initials are a perfectly fine fallback either way.
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(
    () => () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    },
    [],
  );

  return (
    <div
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      onClick={onClick}
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent-muted font-semibold text-indigo-200",
        onClick && "cursor-pointer",
        className,
      )}
    >
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photoUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        initialsOf(firstName, lastName)
      )}
    </div>
  );
}
