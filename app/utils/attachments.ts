import type { AttachedFile } from "~~/shared/types/file";

export interface Attachment extends AttachedFile {
  preview?: string;
}

const previewOf = (file: File): string | undefined =>
  file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;

const release = (files: Attachment[]): void => {
  for (const { preview } of files) if (preview) URL.revokeObjectURL(preview);
};

const { run: save } = useAction(api.attachment.upload);

const upload = async (file: File): Promise<Attachment> => ({ ...(await save(file)), preview: previewOf(file) });

export const Attachments = { release, upload };
