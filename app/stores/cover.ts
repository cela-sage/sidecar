import type { RuleAddress } from "~~/lib/rule/store";

export type Cover =
  /** `from` is the level they were opened at, whose way up to the project stays on screen. */
  { address: RuleAddress; from: RuleAddress; view: "rules" } | { view: "settings" };

/** The screen that stands over the panel, which goes as soon as another place opens. */
export const $cover = defineStore(() => {
  const front = ref<Cover>();

  const isOpen = computed(() => !!front.value);
  const isSettings = computed(() => front.value?.view === "settings");
  const rules = computed(() => (front.value?.view === "rules" ? front.value : undefined));

  const close = (): void => {
    front.value = undefined;
  };

  const openRules = (address: RuleAddress, from: RuleAddress = address): void => {
    front.value = { address, from, view: "rules" };
  };

  const toggleSettings = (): void => {
    front.value = isSettings.value ? undefined : { view: "settings" };
  };

  return { close, isOpen, isSettings, openRules, rules, toggleSettings };
});
