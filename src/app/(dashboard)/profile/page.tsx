"use client";

import { useEffect, useState } from "react";
import { usersApi } from "@/lib/api";
import { ApiError } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { useApiData, getErrorMessage } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Badge, UserStatusBadge } from "@/components/ui/Badge";
import { StepUpTotpDialog } from "@/components/ui/StepUpTotpDialog";
import { Spinner } from "@/components/ui/Spinner";
import { formatDateTime } from "@/lib/utils/format";
import type { UserProfileDetails } from "@/types";
import { AvatarUploader } from "@/components/profile/AvatarUploader";
import { SocialLinksEditor } from "@/components/profile/SocialLinksEditor";
import { PasskeysManager } from "@/components/profile/PasskeysManager";

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const { data: details, isLoading, refetch } = useApiData(() => usersApi.getMyProfileDetails(), []);

  const [form, setForm] = useState<Partial<UserProfileDetails>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (details) setForm(details);
  }, [details]);

  if (!user) return null;

  const update = (key: keyof UserProfileDetails, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await usersApi.updateMyProfileDetails(form);
      await refetch();
      toast.push("Profile updated.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const data = await usersApi.exportMe();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `export-${user.username}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.push("Export downloaded.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsExporting(false);
    }
  };

  const handleDelete = async (totpCode: string) => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await usersApi.deleteMe(totpCode);
      toast.push("Account deleted.", "success");
      await logout();
    } catch (err) {
      // Keep the dialog open on failure - a wrong/expired TOTP code is exactly the case where
      // the person should get to immediately try again with a fresh one, not lose their place.
      setDeleteError(
        err instanceof ApiError && err.statusCode === 401
          ? "Re-authentication failed. If your account has a passkey, authenticator codes are no longer accepted here: ask an administrator to delete your account."
          : err instanceof ApiError
            ? err.message
            : getErrorMessage(err),
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const roleNames = user.userRoles.map((ur) => ur.role.name);

  return (
    <div className="max-w-2xl">
      <PageHeader title="Profile" description="Manage your account." />

      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Identity</CardTitle>
            <div className="flex gap-1.5">
              {roleNames.map((name) => (
                <Badge key={name} tone="accent">
                  {name}
                </Badge>
              ))}
              <UserStatusBadge status={user.status} />
            </div>
          </CardHeader>
          <CardBody className="flex flex-col gap-4">
            <AvatarUploader userId={user.id} firstName={user.firstName} lastName={user.lastName} />
            <p className="text-xs text-text-muted">
              These fields are managed by an administrator and can&apos;t be edited here.
            </p>
            <div className="grid grid-cols-2 gap-4">
              <Input label="First name" value={user.firstName} disabled />
              <Input label="Last name" value={user.lastName} disabled />
              <Input label="Work email" value={user.workEmail} disabled mono />
              <Input label="Username" value={user.username} disabled mono />
            </div>
            <p className="text-xs text-text-muted">Account created {formatDateTime(user.createdAt)}</p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Extended profile</CardTitle>
          </CardHeader>
          <CardBody>
            {isLoading ? (
              <Spinner />
            ) : (
              <form onSubmit={handleSave} className="flex flex-col gap-4">
                <Textarea
                  label="Bio"
                  value={form.bio ?? ""}
                  onChange={(e) => update("bio", e.target.value)}
                  placeholder="A short introduction about you"
                />
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Personal email"
                    type="email"
                    value={form.personalEmail ?? ""}
                    onChange={(e) => update("personalEmail", e.target.value)}
                  />
                  <Input label="Phone" value={form.phone ?? ""} onChange={(e) => update("phone", e.target.value)} />
                  <Input
                    label="Location"
                    value={form.location ?? ""}
                    onChange={(e) => update("location", e.target.value)}
                  />
                  <Input
                    label="Country"
                    value={form.country ?? ""}
                    onChange={(e) => update("country", e.target.value)}
                  />
                  <Input
                    label="Company"
                    value={form.company ?? ""}
                    onChange={(e) => update("company", e.target.value)}
                  />
                  <Input
                    label="Job title"
                    value={form.jobTitle ?? ""}
                    onChange={(e) => update("jobTitle", e.target.value)}
                  />
                  <Input
                    label="Website"
                    type="url"
                    value={form.websiteUrl ?? ""}
                    onChange={(e) => update("websiteUrl", e.target.value)}
                  />
                  <Input
                    label="Language"
                    hint="ISO code, e.g. fr, en"
                    value={form.language ?? ""}
                    onChange={(e) => update("language", e.target.value)}
                  />
                  <Input
                    label="Timezone"
                    hint="e.g. Europe/Paris"
                    value={form.timezone ?? ""}
                    onChange={(e) => update("timezone", e.target.value)}
                  />
                </div>
                <div className="flex justify-end">
                  <Button type="submit" size="sm" isLoading={isSaving}>
                    Save
                  </Button>
                </div>
              </form>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Social links</CardTitle>
          </CardHeader>
          <CardBody>
            {isLoading ? (
              <Spinner />
            ) : (
              <form onSubmit={handleSave} className="flex flex-col gap-4">
                <SocialLinksEditor
                  value={form.socialLinks ?? {}}
                  onChange={(next) => setForm((f) => ({ ...f, socialLinks: next }))}
                />
                <div className="flex justify-end">
                  <Button type="submit" size="sm" isLoading={isSaving}>
                    Save
                  </Button>
                </div>
              </form>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Passkeys</CardTitle>
          </CardHeader>
          <CardBody>
            <PasskeysManager />
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Your data</CardTitle>
          </CardHeader>
          <CardBody className="flex items-center justify-between">
            <p className="text-sm text-text-muted">Download a copy of everything linked to your account.</p>
            <Button variant="secondary" size="sm" onClick={handleExport} isLoading={isExporting}>
              Export my data
            </Button>
          </CardBody>
        </Card>

        <Card className="border-red-900/50">
          <CardHeader>
            <CardTitle className="text-red-300">Danger zone</CardTitle>
          </CardHeader>
          <CardBody className="flex items-center justify-between">
            <p className="text-sm text-text-muted">Permanently delete your account. This can&apos;t be undone.</p>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                setDeleteError(null);
                setDeleteDialogOpen(true);
              }}
            >
              Delete my account
            </Button>
          </CardBody>
        </Card>
      </div>

      <StepUpTotpDialog
        isOpen={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleDelete}
        title="Delete your account?"
        description="This is permanent. If you still own platforms, are the responsible party of a team planning, or have created planning items, deletion will be refused until you resolve those first. Enter a fresh code from your authenticator app to confirm."
        confirmLabel="Delete permanently"
        isLoading={isDeleting}
        error={deleteError}
      />
    </div>
  );
}
