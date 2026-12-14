import { apiClient } from "./client";
import type { FileAsset } from "@/types";

/** A file attaches to at most ONE of these three - see `FilesService.assertSingleParent()` on the backend. */
export interface FileParent {
  planningEntryId?: string;
  projectId?: string;
  contractId?: string;
}

export const filesApi = {
  upload: (file: File, parent: FileParent = {}) => {
    const formData = new FormData();
    formData.append("file", file);
    if (parent.planningEntryId) formData.append("planningEntryId", parent.planningEntryId);
    if (parent.projectId) formData.append("projectId", parent.projectId);
    if (parent.contractId) formData.append("contractId", parent.contractId);
    return apiClient.upload<FileAsset>("/files", formData);
  },
  getMetadata: (id: string) => apiClient.get<FileAsset>(`/files/${id}`),
  download: (file: FileAsset) => apiClient.download(`/files/${file.id}/download`, file.originalName),
  delete: (id: string) => apiClient.delete<{ message: string }>(`/files/${id}`),
};
