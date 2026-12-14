"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { rolesApi, permissionsApi } from "@/lib/api";
import { useApiData } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import { PermissionPicker } from "@/components/platform/PermissionPicker";

export default function NewRolePage() {
  const router = useRouter();
  const toast = useToast();
  const { data: permissions, isLoading } = useApiData(() => permissionsApi.list(), []);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [level, setLevel] = useState("15");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const role = await rolesApi.create({
        name,
        description: description || undefined,
        level: Number(level),
        permissionKeys: Array.from(selectedKeys),
      });
      toast.push("Role created.", "success");
      router.push(`/roles/${role.id}`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="New role"
        description="Level sets the hierarchy rank (0 = owner; the higher the number, the less authority it has)."
      />

      {error && (
        <Alert variant="error" className="mb-4">
          {error}
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <Card>
          <CardBody className="flex flex-col gap-4">
            <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} />
            <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
            <Input
              label="Hierarchy level"
              type="number"
              min={1}
              required
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              hint="Must be higher than your own role's level — you can't create a role as powerful as, or more powerful than, yours."
            />
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <p className="mb-4 text-sm font-medium text-text-primary">Permissions</p>
            {isLoading ? (
              <Spinner />
            ) : (
              <PermissionPicker allPermissions={permissions ?? []} selectedKeys={selectedKeys} onChange={setSelectedKeys} />
            )}
          </CardBody>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" isLoading={isSubmitting}>
            Create role
          </Button>
        </div>
      </form>
    </div>
  );
}
