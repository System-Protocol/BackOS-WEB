"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { platformsApi } from "@/lib/api";
import { useToast } from "@/lib/toast/ToastContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";

export default function NewPlatformPage() {
  const router = useRouter();
  const toast = useToast();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const platform = await platformsApi.create({ name, description: description || undefined, url: url || undefined });
      toast.push("Platform created.", "success");
      router.push(`/platforms/${platform.id}`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl">
      <PageHeader title="New platform" description="The slug is generated automatically from the name." />

      {error && (
        <Alert variant="error" className="mb-4">
          {error}
        </Alert>
      )}

      <Card>
        <CardBody>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Portfolio" autoFocus />
            <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
            <Input label="URL (optional)" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com" />
            <div className="flex justify-end">
              <Button type="submit" isLoading={isSubmitting}>
                Create platform
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
