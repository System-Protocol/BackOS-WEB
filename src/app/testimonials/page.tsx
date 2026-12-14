"use client";

import { publicTestimonialsApi } from "@/lib/api/clients";
import { useApiData } from "@/lib/hooks/useApiData";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { siteConfig } from "@/config/site.config";

/**
 * Public (unauthenticated) testimonials wall - frontend counterpart to the backend's
 * `@Public()` `GET /clients/public/testimonials` route, which had no page consuming it at all.
 */
export default function PublicTestimonialsPage() {
  const { data: testimonials, isLoading, error } = useApiData(() => publicTestimonialsApi.list(), []);

  return (
    <div className="min-h-screen bg-background px-4 py-16">
      <div className="mx-auto max-w-4xl">
        <div className="mb-12 text-center">
          <h1 className="font-display text-3xl tracking-wide text-text-primary">What clients say</h1>
          <p className="mt-2 text-sm text-text-muted">Feedback from teams who&apos;ve worked with {siteConfig.name}.</p>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : error ? (
          <Alert variant="error">{error}</Alert>
        ) : !testimonials || testimonials.length === 0 ? (
          <EmptyState title="No testimonials yet" description="Check back soon." />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2">
            {testimonials.map((t) => (
              <div key={t.id} className="rounded-lg border border-border-default bg-surface p-5">
                <span className="text-amber-400">{"★".repeat(t.testimonialRating)}</span>
                <p className="mt-3 text-sm leading-relaxed text-text-secondary">&ldquo;{t.testimonialText}&rdquo;</p>
                <p className="mt-4 text-sm font-medium text-text-primary">
                  {t.firstName} {t.lastName}
                </p>
                {t.companyName && <p className="text-xs text-text-muted">{t.companyName}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
