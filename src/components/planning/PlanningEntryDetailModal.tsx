"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Select } from "@/components/ui/Select";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FileDropzone } from "@/components/files/FileDropzone";
import { TypeTag } from "./TypePicker";
import { describeEntryWhen } from "@/lib/utils/date";
import { PLANNING_STATUS_LABEL, PLANNING_STATUS_TONE } from "@/lib/utils/planning-theme";
import type { FileAsset, PlanningEntry, PlatformMember } from "@/types";

/** Lets the detail view manage who an entry is assigned to (platform planning only). */
export interface EntryAssignment {
  members: PlatformMember[];
  canManage: boolean;
  onAdd: (userId: string) => Promise<void>;
  onRemove: (userId: string) => Promise<void>;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border-t border-border-subtle pt-4">
      <h3 className="text-sm font-medium text-text-secondary">{title}</h3>
      {children}
    </section>
  );
}

function AssigneesSection({ entry, assignment }: { entry: PlanningEntry; assignment: EntryAssignment }) {
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const assigned = entry.assignees ?? [];
  const assignedIds = new Set(assigned.map((a) => a.userId));
  const available = assignment.members.filter((m) => !assignedIds.has(m.userId));

  const run = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    try {
      await action();
    } finally {
      setBusy(null);
    }
  };

  return (
    <Section title="Assigned to">
      {assigned.length === 0 ? (
        <p className="text-sm text-text-muted">Nobody yet.</p>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {assigned.map((a) => (
            <li key={a.id}>
              <Badge tone="accent" className="gap-1.5 py-1 pl-2.5 pr-1.5">
                {a.user ? `${a.user.firstName} ${a.user.lastName}` : a.userId}
                {assignment.canManage && (
                  <button
                    type="button"
                    aria-label="Remove assignee"
                    disabled={busy === a.userId}
                    onClick={() => run(a.userId, () => assignment.onRemove(a.userId))}
                    className="cursor-pointer rounded px-1 text-indigo-300/70 hover:text-indigo-100 disabled:opacity-50"
                  >
                    ✕
                  </button>
                )}
              </Badge>
            </li>
          ))}
        </ul>
      )}

      {assignment.canManage && available.length > 0 && (
        <div className="flex items-center gap-2">
          <Select aria-label="Member to assign" value={selected} onChange={(e) => setSelected(e.target.value)} className="flex-1">
            <option value="">Choose a member…</option>
            {available.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.user.firstName} {m.user.lastName}
              </option>
            ))}
          </Select>
          <Button
            size="sm"
            variant="secondary"
            disabled={!selected}
            isLoading={busy === "add"}
            onClick={() =>
              run("add", async () => {
                await assignment.onAdd(selected);
                setSelected("");
              })
            }
          >
            Assign
          </Button>
        </div>
      )}
    </Section>
  );
}

function EntryDetail({
  entry,
  canEdit,
  onEdit,
  onDelete,
  assignment,
}: {
  entry: PlanningEntry;
  canEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
  assignment?: EntryAssignment;
}) {
  const [attachments, setAttachments] = useState<FileAsset[]>(entry.attachments ?? []);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const when = describeEntryWhen(entry);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <TypeTag type={entry.type} />
        {entry.status && <Badge tone={PLANNING_STATUS_TONE[entry.status]}>{PLANNING_STATUS_LABEL[entry.status]}</Badge>}
        {entry.programEntryId && <Badge>From a program</Badge>}
      </div>

      {when && <p className="text-sm text-text-primary">{when}</p>}

      {entry.description ? (
        <p className="whitespace-pre-line text-sm text-text-secondary">{entry.description}</p>
      ) : (
        <p className="text-sm text-text-muted">No description.</p>
      )}

      {assignment && <AssigneesSection entry={entry} assignment={assignment} />}

      <Section title="Attachments">
        <FileDropzone
          planningEntryId={entry.id}
          existingFiles={attachments}
          onUploaded={(f) => setAttachments((prev) => [...prev, f])}
          onDeleted={(id) => setAttachments((prev) => prev.filter((f) => f.id !== id))}
        />
      </Section>

      {canEdit && (
        <div className="flex justify-between gap-2 border-t border-border-subtle pt-4">
          <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(true)} className="text-red-400 hover:text-red-300">
            Delete
          </Button>
          <Button size="sm" onClick={onEdit}>
            Edit
          </Button>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          onDelete();
        }}
        title="Delete this item?"
        description="This can't be undone."
        confirmLabel="Delete"
      />
    </div>
  );
}

export function PlanningEntryDetailModal({
  entry,
  onClose,
  canEdit,
  onEdit,
  onDelete,
  assignment,
}: {
  entry: PlanningEntry | null;
  onClose: () => void;
  canEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
  assignment?: EntryAssignment;
}) {
  if (!entry) return null;

  return (
    <Modal isOpen onClose={onClose} title={entry.title} maxWidthClass="max-w-xl">
      {/* Keyed by entry so attachments never carry over from the previously opened item. */}
      <EntryDetail key={entry.id} entry={entry} canEdit={canEdit} onEdit={onEdit} onDelete={onDelete} assignment={assignment} />
    </Modal>
  );
}
