"use client";

import { useState } from "react";
import { usersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth/AuthContext";
import { useApiData } from "@/lib/hooks/useApiData";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";

export function NewDirectMessageModal({
  isOpen,
  onClose,
  onSend,
  isSubmitting,
  error,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSend: (userId: string, content: string) => void;
  isSubmitting: boolean;
  error?: string | null;
}) {
  const { jwt } = useAuth();
  const { data: users } = useApiData(() => usersApi.list(), []);
  const [userId, setUserId] = useState("");
  const [content, setContent] = useState("");

  const others = (users ?? []).filter((u) => u.id !== jwt?.userId && u.status === "ACTIVE");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !content.trim()) return;
    onSend(userId, content.trim());
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="New message">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && <Alert variant="error">{error}</Alert>}
        <Select label="To" required value={userId} onChange={(e) => setUserId(e.target.value)}>
          <option value="">Choose a person…</option>
          {others.map((u) => (
            <option key={u.id} value={u.id}>
              {u.firstName} {u.lastName}
            </option>
          ))}
        </Select>
        <Textarea label="Message" required value={content} onChange={(e) => setContent(e.target.value)} autoFocus />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" isLoading={isSubmitting} disabled={!userId || !content.trim()}>
            Send
          </Button>
        </div>
      </form>
    </Modal>
  );
}
