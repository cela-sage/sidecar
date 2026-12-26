import type { RuleAddress } from "~~/lib/rule/store";

export interface RulesCover {
  address: RuleAddress;
  /** The level they were opened at, whose way up to the project stays on screen. */
  from: RuleAddress;
}

/** The rules that stand over the panel, which go as soon as another place opens. */
export const $cover = defineStore(() => {
  const rules = ref<RulesCover>();

  const isOpen = computed(() => !!rules.value);

  const close = (): void => {
    rules.value = undefined;
  };

  const openRules = (address: RuleAddress, from: RuleAddress = address): void => {
    rules.value = { address, from };
  };

  return { close, isOpen, openRules, rules };
});
