"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

/** Networks with a dedicated row (a recognizable icon-ish label + a sensible placeholder). Any other name can be added as "Custom". */
const KNOWN_NETWORKS: { key: string; label: string; placeholder: string }[] = [
  { key: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/in/…" },
  { key: "github", label: "GitHub", placeholder: "https://github.com/…" },
  { key: "twitter", label: "X / Twitter", placeholder: "https://x.com/…" },
  { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/…" },
  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/…" },
];

/**
 * Edits `UserProfileDetails.socialLinks` (`Record<string, string>`): one input per known network,
 * plus freeform rows for anything else already saved or newly added. An emptied field is dropped
 * entirely rather than saved as `""`, so it doesn't linger as an empty link on a public profile.
 */
export function SocialLinksEditor({
  value,
  onChange,
}: {
  value: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
}) {
  const [customKey, setCustomKey] = useState("");
  const knownKeys = new Set(KNOWN_NETWORKS.map((n) => n.key));
  const customEntries = Object.entries(value).filter(([key]) => !knownKeys.has(key));

  const setLink = (key: string, url: string) => {
    const next = { ...value };
    if (url.trim() === "") delete next[key];
    else next[key] = url.trim();
    onChange(next);
  };

  const addCustom = () => {
    const key = customKey.trim();
    if (!key || value[key] !== undefined) return;
    onChange({ ...value, [key]: "" });
    setCustomKey("");
  };

  return (
    <div className="flex flex-col gap-3">
      {KNOWN_NETWORKS.map((network) => (
        <Input
          key={network.key}
          label={network.label}
          type="url"
          placeholder={network.placeholder}
          value={value[network.key] ?? ""}
          onChange={(e) => setLink(network.key, e.target.value)}
        />
      ))}

      {customEntries.map(([key, url]) => (
        <div key={key} className="flex items-end gap-2">
          <Input label={key} type="url" value={url} onChange={(e) => setLink(key, e.target.value)} className="flex-1" />
          <Button type="button" variant="ghost" size="sm" onClick={() => setLink(key, "")}>
            Remove
          </Button>
        </div>
      ))}

      <div className="flex items-end gap-2">
        <Input
          label="Add another network"
          placeholder="e.g. mastodon, dribbble…"
          value={customKey}
          onChange={(e) => setCustomKey(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addCustom();
            }
          }}
          className="flex-1"
        />
        <Button type="button" variant="ghost" size="sm" onClick={addCustom} disabled={!customKey.trim()}>
          Add
        </Button>
      </div>
    </div>
  );
}
