import type { WritableComputedRef } from "vue";

export interface FileLines {
  path: string;
  lines: [number, number];
}

/** What is picked in the pane beside each conversation, and the lines a link asked the open file for. */
export const $picks = defineStore(() => {
  const sidecar = $sidecar();
  const lines = ref<FileLines>();

  const byConversation = (): WritableComputedRef<string | undefined> => {
    const picks = ref<Partial<Record<string, string>>>({});
    return computed({
      get: () => (sidecar.sessionKey ? picks.value[sidecar.sessionKey] : undefined),
      set: (pick) => {
        if (sidecar.sessionKey) picks.value = { ...picks.value, [sidecar.sessionKey]: pick };
      },
    });
  };

  return { file: byConversation(), lines, page: byConversation(), turn: byConversation() };
});
