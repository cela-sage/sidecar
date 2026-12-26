import { useDocumentVisibility } from "@vueuse/core";

/** Takes the chat in front and whoever the prompt goes to as seen, for as long as the window is on screen. */
export const useSeenInFront = (): void => {
  const sidecar = $sidecar();
  const task = $task();
  const { draft } = $composer();
  const { seen } = $conversation();
  const visibility = useDocumentVisibility();

  watchEffect(() => {
    if (visibility.value !== "visible") return;
    for (const key of [task.slug ? undefined : sidecar.sessionKey, draft.hearer?.talk]) if (key) void seen.see(key);
  });
};
