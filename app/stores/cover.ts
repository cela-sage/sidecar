import type { RuleAddress } from "~~/lib/rule/store";

export interface RulesCover {
  address: RuleAddress;
  from: RuleAddress;
}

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
