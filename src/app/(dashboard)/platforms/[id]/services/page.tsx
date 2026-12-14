"use client";

import { useState } from "react";
import { serviceCatalogApi, platformServicesApi } from "@/lib/api";
import { usePlatformDetail } from "@/lib/platform/PlatformDetailContext";
import { useApiData } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ServiceConfigForm } from "@/components/platform/ServiceConfigForm";
import { ProfileFieldsModal } from "@/components/platform/ProfileFieldsModal";
import type { ServiceBlueprint } from "@/types";

/**
 * Orders the catalog so a service always comes after the ones it depends on (Mailing, then
 * Auth & User, then Scheduler) - the order in which they can actually be enabled.
 */
function sortByDependencies(catalog: ServiceBlueprint[]): ServiceBlueprint[] {
  const byKey = new Map(catalog.map((b) => [b.key, b]));
  const depth = (blueprint: ServiceBlueprint, seen = new Set<string>()): number => {
    if (seen.has(blueprint.key)) return 0;
    seen.add(blueprint.key);
    const parents = (blueprint.dependsOn ?? []).map((key) => byKey.get(key)).filter((b): b is ServiceBlueprint => Boolean(b));
    return parents.length === 0 ? 0 : 1 + Math.max(...parents.map((parent) => depth(parent, seen)));
  };
  return [...catalog].sort((a, b) => depth(a) - depth(b));
}

export default function PlatformServicesPage() {
  const { platform } = usePlatformDetail();
  const toast = useToast();

  const { data: catalog, isLoading: catalogLoading, error: catalogError } = useApiData(() => serviceCatalogApi.list(), []);
  const { data: enabledServices, isLoading: enabledLoading, error: enabledError, refetch } = useApiData(
    () => platformServicesApi.list(platform.id),
    [platform.id],
  );

  const [configuring, setConfiguring] = useState<ServiceBlueprint | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDisable, setConfirmDisable] = useState<string | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);

  const enabledMap = new Map((enabledServices ?? []).map((s) => [s.serviceKey, s]));
  const nameOf = (key: string) => (catalog ?? []).find((b) => b.key === key)?.name ?? key;
  const isGenerated = platform.status === "ACTIVE" || platform.status === "GENERATING";

  const handleEnable = async (config: Record<string, unknown>) => {
    if (!configuring) return;
    setFormError(null);
    setIsSubmitting(true);
    try {
      await platformServicesApi.enable(platform.id, configuring.key, config);
      await refetch();
      toast.push(`Service "${configuring.name}" enabled.`, "success");
      const opensToExternalUsers = configuring.key === "auth-user" && config.allowExternalUsers === true;
      setConfiguring(null);
      // Second step of opening the service to external users: say what their profile contains.
      if (opensToExternalUsers) setEditingProfile(true);
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDisable = async () => {
    if (!confirmDisable) return;
    try {
      await platformServicesApi.disable(platform.id, confirmDisable);
      await refetch();
      toast.push("Service disabled.", "success");
      setConfirmDisable(null);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  const isLoading = catalogLoading || enabledLoading;
  const error = catalogError ?? enabledError;

  return (
    <div>
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : error ? (
        <Alert variant="error">{error}</Alert>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {sortByDependencies(catalog ?? []).map((blueprint) => {
            const enabled = enabledMap.get(blueprint.key);
            // Prerequisites this service is still missing (it can't be enabled until they are on)...
            const missing = (blueprint.dependsOn ?? []).filter((key) => !enabledMap.has(key));
            // ...and the ACTIVE services that rely on this one (it can't be switched off underneath them).
            const activeDependents = (catalog ?? []).filter(
              (other) => (other.dependsOn ?? []).includes(blueprint.key) && enabledMap.has(other.key),
            );
            const externalUsersOn =
              blueprint.key === "auth-user" && enabled?.config?.allowExternalUsers === true;
            return (
              <Card key={blueprint.key}>
                <CardHeader>
                  <CardTitle>{blueprint.name}</CardTitle>
                  <Badge tone={enabled ? "success" : "neutral"}>{enabled ? "Active" : "Inactive"}</Badge>
                </CardHeader>
                <CardBody className="flex flex-col gap-3">
                  <p className="text-sm text-text-secondary">{blueprint.description}</p>

                  {(blueprint.dependsOn ?? []).length > 0 && (
                    <p className="text-xs text-text-muted">
                      Requires: {(blueprint.dependsOn ?? []).map((key) => nameOf(key)).join(", ")}
                    </p>
                  )}
                  {!enabled && missing.length > 0 && (
                    <p className="text-xs text-warning">Enable {missing.map((key) => nameOf(key)).join(" and ")} first.</p>
                  )}
                  {enabled && activeDependents.length > 0 && (
                    <p className="text-xs text-text-muted">
                      Needed by {activeDependents.map((other) => other.name).join(", ")} - disable {activeDependents.length > 1 ? "them" : "it"} first to switch this one off.
                    </p>
                  )}
                  {blueprint.key === "auth-user" && enabled && (
                    <p className="text-xs text-text-muted">
                      Internal sign-in (BackOS username + authenticator code) is always on.{" "}
                      {externalUsersOn
                        ? "External users (visitors and customers) can also sign up and sign in with an e-mailed code."
                        : "External users are not enabled."}
                    </p>
                  )}

                  <div className="flex flex-wrap justify-end gap-2">
                    {externalUsersOn && (
                      <Button variant="ghost" size="sm" onClick={() => setEditingProfile(true)}>
                        Profile fields
                      </Button>
                    )}
                    {enabled && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmDisable(blueprint.key)}
                        disabled={activeDependents.length > 0}
                        title={activeDependents.length > 0 ? `Needed by ${activeDependents.map((o) => o.name).join(", ")}` : undefined}
                      >
                        <span className="text-red-400">Disable</span>
                      </Button>
                    )}
                    <Button
                      variant={enabled ? "secondary" : "primary"}
                      size="sm"
                      onClick={() => setConfiguring(blueprint)}
                      disabled={!enabled && missing.length > 0}
                      title={!enabled && missing.length > 0 ? `Enable ${missing.map((key) => nameOf(key)).join(" and ")} first` : undefined}
                    >
                      {enabled ? "Edit config" : "Enable"}
                    </Button>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      <Modal isOpen={configuring !== null} onClose={() => setConfiguring(null)} title={configuring ? `Configure "${configuring.name}"` : ""}>
        {configuring && (
          <ServiceConfigForm
            blueprint={configuring}
            initialConfig={enabledMap.get(configuring.key)?.config ?? undefined}
            onSubmit={handleEnable}
            onCancel={() => setConfiguring(null)}
            isSubmitting={isSubmitting}
            error={formError}
          />
        )}
      </Modal>

      {editingProfile && (
        <ProfileFieldsModal
          platformId={platform.id}
          isLocked={isGenerated}
          onClose={() => setEditingProfile(false)}
          onSaved={() => void refetch()}
        />
      )}

      <ConfirmDialog
        isOpen={confirmDisable !== null}
        onClose={() => setConfirmDisable(null)}
        onConfirm={handleDisable}
        title="Disable this service?"
        description="It won't be included in the next generation of this platform."
        confirmLabel="Disable"
      />
    </div>
  );
}
