"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { clientsApi, platformsApi } from "@/lib/api";
import { useApiData, getErrorMessage } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import type { ClientType } from "@/types";

export default function NewClientPage() {
  const router = useRouter();
  const toast = useToast();
  const { data: platforms } = useApiData(() => platformsApi.list(), []);

  const [type, setType] = useState<ClientType>("COMPANY");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [platformId, setPlatformId] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const client = await clientsApi.create({
        type,
        firstName,
        lastName,
        email,
        phone: phone || undefined,
        companyName: type === "COMPANY" ? companyName || undefined : undefined,
        platformId: platformId || undefined,
        notes: notes || undefined,
      });
      toast.push("Client created.", "success");
      router.push(`/clients/${client.id}`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl">
      <PageHeader backHref="/clients" title="New client" description="Add a person or company you deliver work for." />

      {error && (
        <Alert variant="error" className="mb-4">
          {error}
        </Alert>
      )}

      <Card>
        <CardBody>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Select label="Type" value={type} onChange={(e) => setType(e.target.value as ClientType)}>
              <option value="COMPANY">Company</option>
              <option value="INDIVIDUAL">Individual</option>
            </Select>

            {type === "COMPANY" && (
              <Input label="Company name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="First name" required value={firstName} onChange={(e) => setFirstName(e.target.value)} autoFocus />
              <Input label="Last name" required value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              <Input label="Phone (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>

            <Select label="Linked platform (optional)" value={platformId} onChange={(e) => setPlatformId(e.target.value)}>
              <option value="">None</option>
              {(platforms ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>

            <Textarea label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />

            <div className="flex justify-end">
              <Button type="submit" isLoading={isSubmitting}>
                Create client
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
