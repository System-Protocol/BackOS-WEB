"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { platformsApi } from "@/lib/api";
import { useApiData } from "@/lib/hooks/useApiData";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { PlatformStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { SearchInput } from "@/components/ui/SearchInput";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";

export default function PlatformsPage() {
  const [includeArchived, setIncludeArchived] = useState(false);
  const [query, setQuery] = useState("");
  const { data: platforms, isLoading, error } = useApiData(
    () => platformsApi.list(includeArchived),
    [includeArchived],
  );

  const filtered = useMemo(() => {
    if (!platforms) return [];
    const q = query.trim().toLowerCase();
    if (!q) return platforms;
    return platforms.filter((platform) =>
      [platform.name, platform.slug, platform.description ?? ""].join(" ").toLowerCase().includes(q),
    );
  }, [platforms, query]);

  return (
    <div>
      <PageHeader
        title="Platforms"
        description="Platforms you own or have been given access to."
        action={
          <Link href="/platforms/new">
            <Button size="sm">New platform</Button>
          </Link>
        }
        search={
          platforms && platforms.length > 0 ? (
            <SearchInput value={query} onChange={setQuery} placeholder="Search platforms…" />
          ) : undefined
        }
      />

      <div className="mb-4">
        <Checkbox
          label="Show archived platforms"
          checked={includeArchived}
          onChange={(e) => setIncludeArchived(e.target.checked)}
        />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : error ? (
        <Alert variant="error">{error}</Alert>
      ) : !platforms || platforms.length === 0 ? (
        <EmptyState
          title="No platforms yet"
          description="Create your first platform to start defining tables and generating a backend."
          action={
            <Link href="/platforms/new">
              <Button size="sm">Create a platform</Button>
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState title="No matches" description="Try a different search term." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((platform) => (
            <Link key={platform.id} href={`/platforms/${platform.id}`}>
              <Card className="h-full transition-colors hover:border-border-default">
                <CardBody>
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <p className="font-medium text-text-primary">{platform.name}</p>
                    <PlatformStatusBadge status={platform.status} />
                  </div>
                  <p className="font-mono text-xs text-text-muted">{platform.slug}</p>
                  {platform.description && (
                    <p className="mt-2 line-clamp-2 text-sm text-text-secondary">{platform.description}</p>
                  )}
                </CardBody>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
