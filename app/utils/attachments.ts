import { uniqBy } from "es-toolkit";
import type { ComposerPieceItem } from "~/components/composer/input.vue";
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
const { run: point } = useAction(api.attachment.point);

const upload = async (file: File): Promise<Attachment> => {
  const original = file.size > UploadedFiles.maxBytes && ShellPicks.pathOf(file);
  const got = await (original ? point(original) : save(file));
  return { ...got, preview: previewOf(file) };
};

const added = (files: Attachment[], got: Attachment): Attachment[] => uniqBy([...files, got], (one) => one.path);

const pieceOf = ({ name, path, preview }: Attachment): ComposerPieceItem => ({
  id: path,
  icon: "paperclip",
  label: name,
  preview,
  tip: path,
});

export const Attachments = { added, pieceOf, release, upload };
