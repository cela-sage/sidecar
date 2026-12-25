import type { ComputedRef } from "vue";
import type { ComposerPieceItem } from "~/components/composer/input.vue";

/** What a chat's draft holds beside its words. */
export const usePromptPieces = (
  keyOf: () => string | undefined = () => $composer().draft.key,
): ComputedRef<ComposerPieceItem[]> => {
  const { draft } = $composer();
  const held = computed(() => draft.heldOf(keyOf()));

  return computed(() => [
    ...(held.value?.blocks ?? []).map(({ id, isReply, label, pick, remark, text }): ComposerPieceItem => {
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
    ...(held.value?.files ?? []).map(Attachments.pieceOf),
  ]);
};
