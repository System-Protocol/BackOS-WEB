"use client";

import { useRef, useState } from "react";
import { usersApi } from "@/lib/api/users";
import { useToast } from "@/lib/toast/ToastContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { Avatar } from "@/components/ui/Avatar";
import { AvatarCropModal } from "@/components/profile/AvatarCropModal";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";

const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_SOURCE_BYTES = 15 * 1024 * 1024; // generous - the crop step downsizes to 480x480 regardless

/**
 * Full profile-photo flow: pick an image, crop it (see `AvatarCropModal`), upload the cropped
 * result, and show it - clicking the avatar opens a full-size preview. Bump `photoVersion` to
 * force every `Avatar` instance for this user to reload (their object-URL cache is keyed by a
 * fresh mount only, not by content) after a successful upload.
 */
export function AvatarUploader({
  userId,
  firstName,
  lastName,
}: {
  userId: string;
  firstName: string;
  lastName: string;
}) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [photoVersion, setPhotoVersion] = useState(0);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.push("Please choose a PNG, JPEG or WEBP image.", "error");
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      toast.push("This image is too large.", "error");
      return;
    }
    setPendingFile(file);
  };

  const handleCropped = async (blob: Blob) => {
    setPendingFile(null);
    setIsUploading(true);
    try {
      await usersApi.uploadMyAvatar(blob);
      setPhotoVersion((v) => v + 1);
      toast.push("Profile photo updated.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <div className="relative">
        <Avatar
          key={photoVersion}
          userId={userId}
          firstName={firstName}
          lastName={lastName}
          size={72}
          onClick={() => setIsPreviewOpen(true)}
        />
        {isUploading && (
          <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50">
            <Spinner size={20} />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <input ref={inputRef} type="file" accept={ACCEPTED_TYPES.join(",")} onChange={handleFileChange} className="hidden" />
        <Button type="button" variant="ghost" size="sm" onClick={() => inputRef.current?.click()} disabled={isUploading}>
          Change photo
        </Button>
        <p className="text-xs text-text-muted">Click your photo to preview it. PNG, JPEG or WEBP.</p>
      </div>

      {pendingFile && (
        <AvatarCropModal file={pendingFile} onCancel={() => setPendingFile(null)} onCropped={handleCropped} />
      )}

      {isPreviewOpen && (
        <Modal isOpen onClose={() => setIsPreviewOpen(false)} title="Profile photo">
          <div className="flex justify-center">
            <Avatar key={photoVersion} userId={userId} firstName={firstName} lastName={lastName} size={240} />
          </div>
        </Modal>
      )}
    </div>
  );
}
