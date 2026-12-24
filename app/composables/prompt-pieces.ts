import type { ComputedRef } from "vue";
import type { ComposerPieceItem } from "~/components/composer/input.vue";

export const usePromptPieces = (): ComputedRef<ComposerPieceItem[]> => {
  const prompt = $prompt();

  return computed(() => [
    ...prompt.blocks.map(({ id, isReply, label, pick, remark, text }): ComposerPieceItem => {
      if (isReply) return { icon: "textQuote", id, label, tip: remark?.message };
      if (remark) return { canOpen: true, icon: "message", id, label, tip: text.slice(0, 400) };
      if (!pick) return { id, icon: "textQuote", label, tip: text.slice(0, 400) };
      return {
        icon: "selectArea",
        id,
        isMono: true,
        label,
        pick,
        preview: pick.picture && UploadedFiles.srcOf(pick.picture),
      };
    }),
    ...prompt.files.map((one): ComposerPieceItem => ({
      id: one.path,
      icon: "paperclip",
      label: one.name,
      preview: one.preview,
      tip: one.path,
    })),
  ]);
};
