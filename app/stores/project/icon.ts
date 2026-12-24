import { refAutoReset } from "@vueuse/core";

export interface IconAsk {
  /** The draft project or domain it is for, or a domain's channel. */
  id: string;
  name: string;
  told: string;
  now?: string;
  signal?: AbortSignal;
}

export type IconDraft = Omit<IconAsk, "name" | "now">;

const DRAWS_IN_MS = 2000;

/** The icons Chief of Staff is drawing, and the one it has just drawn, which draws itself in once. */
export const $projectIcon = defineStore(() => {
  const np = $newProject();
  const chart = $projectChart();
  const asked = ref<string[]>([]);
  const fresh = refAutoReset("", DRAWS_IN_MS);

  const draw = async ({ id, signal, ...body }: IconAsk): Promise<string> => {
    asked.value = [...asked.value, id];
    const { icon } = await $fetch<{ icon: string }>("/api/icons/draw", {
      body,
      method: "POST",
      ...(signal ? { signal } : {}),
    }).finally(() => (asked.value = asked.value.filter((one) => one !== id)));
    fresh.value = icon;
    return icon;
  };

  /** Draws the icon of the project that is being set up, or of a domain on its chart. */
  const drawDraft = (draft: IconDraft): Promise<string> => {
    const { icon, name } = chart.find(draft.id)?.domain ?? np.draft;
    return draw({ ...draft, name, ...(icon ? { now: icon } : {}) });
  };

  const setDraft = (id: string, icon: string): void => {
    if (id === ProjectDrafts.PROJECT) np.setFace({ icon });
    else if (chart.find(id)) chart.setIcon(id, icon);
  };

  const isBusy = computed(() => !!asked.value.length);
  const isDrawing = (id: string): boolean => asked.value.includes(id);
  const isFresh = (icon: string): boolean => fresh.value === icon;

  return { draw, drawDraft, isBusy, isDrawing, isFresh, setDraft };
});
