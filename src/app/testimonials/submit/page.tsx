"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { publicTestimonialsApi } from "@/lib/api/clients";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { siteConfig } from "@/config/site.config";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { Checkbox } from "@/components/ui/Checkbox";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/utils/cn";

function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex justify-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          className={cn("text-3xl transition-colors", n <= value ? "text-amber-400" : "text-border-default hover:text-amber-400/50")}
        >
          ★
        </button>
      ))}
    </div>
  );
}

function SubmitTestimonialContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await publicTestimonialsApi.submitByToken(token, {
        testimonialText: text,
        testimonialRating: rating,
        isTestimonialPublic: isPublic,
      });
      setSubmitted(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-base font-bold text-white">
            {siteConfig.shortName.charAt(0)}
          </div>
          <h1 className="font-display text-2xl tracking-wide text-text-primary">Share your feedback</h1>
          <p className="text-sm text-text-muted">Your testimonial helps others learn about {siteConfig.name}.</p>
        </div>

        {!token ? (
          <Alert variant="error">This link is missing its invite token. Please use the link from your email.</Alert>
        ) : submitted ? (
          <Alert variant="success">Thank you! Your testimonial has been submitted.</Alert>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {error && <Alert variant="error">{error}</Alert>}

            <StarPicker value={rating} onChange={setRating} />

            <Textarea
              label="Your testimonial"
              required
              minLength={10}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Tell us about your experience…"
              rows={5}
            />

            <Checkbox
              label="Make this testimonial public"
              description="Public testimonials may be shown on our public testimonials page."
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
            />

            <Button type="submit" isLoading={isSubmitting} disabled={text.trim().length < 10}>
              Submit testimonial
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function SubmitTestimonialPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-background">
          <Spinner size={28} />
        </div>
      }
    >
      <SubmitTestimonialContent />
    </Suspense>
  );
}
