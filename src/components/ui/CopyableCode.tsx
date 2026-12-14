"use client";

import { useState } from "react";
import { cn } from "@/lib/utils/cn";

export function CopyableCode({ value, truncate = false }: { value: string; truncate?: boolean }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title="Copy"
      className={cn(
        "inline-flex items-center gap-1.5 rounded border border-border-default bg-surface-raised px-1.5 py-0.5 font-mono text-xs text-text-secondary hover:border-accent hover:text-text-primary transition-colors",
        truncate && "max-w-[160px]",
      )}
    >
      <span className={cn(truncate && "truncate")}>{value}</span>
      <span className="text-text-muted">{copied ? "✓" : "⧉"}</span>
    </button>
  );
}
