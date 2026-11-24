import { Paperclip, SquareDashedMousePointer, TextQuote } from "@lucide/vue";
import type { ComputedRef } from "vue";
import type { ComposerPieceItem } from "~/components/composer/input.vue";

export const usePromptPieces = (): ComputedRef<ComposerPieceItem[]> => {
  const prompt = $prompt();

  return computed(() => [
    ...prompt.blocks.map(({ id, label, pick, text }): ComposerPieceItem => {
      if (!pick) return { id, icon: TextQuote, label, tip: text.slice(0, 400) };
      return {
        icon: SquareDashedMousePointer,
        id,
        isMono: true,
        label,
        pick,
        preview: pick.picture && UploadedFiles.srcOf(pick.picture),
      };
    }),
    ...prompt.files.map((one) => ({
      id: one.path,
      icon: Paperclip,
      label: one.name,
      preview: one.preview,
      tip: one.path,
    })),
  ]);
};
