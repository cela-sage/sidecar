import type { AttachedFile } from "~~/shared/types/file";

export interface Attachment extends AttachedFile {
  preview?: string;
}

const previewOf = (file: File): string | undefined =>
  file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;

const release = (files: Attachment[]): void => {
  for (const { preview } of files) if (preview) URL.revokeObjectURL(preview);
};

const upload = async (file: File): Promise<Attachment> => {
  const saved = await $fetch<AttachedFile>(`/api/uploads?name=${encodeURIComponent(file.name)}`, {
    body: file,
    headers: { "content-type": file.type || "application/octet-stream" },
    method: "POST",
  });
  return { ...saved, preview: previewOf(file) };
};

export const Attachments = { release, upload };
