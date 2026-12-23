import type { Ref } from "vue";

/** Names a step's own part for the page's moves once it is on screen, so its first entrance stays the one it plays itself. */
export const useStepKey = (key: string): Readonly<Ref<string | undefined>> => {
  const flow = $projectFlow();
  const shown = ref(flow.isStill ? key : undefined);
  onMounted(() => requestAnimationFrame(() => (shown.value = key)));
  return shown;
};
