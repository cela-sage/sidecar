import { useIntersectionObserver, type MaybeComputedElementRef } from "@vueuse/core";
import type { ComputedRef, MaybeRefOrGetter } from "vue";
import type { RuleCheck } from "~~/shared/types/permission";

export interface ShellGate {
  warn: ComputedRef<string>;
}

// Asked only while the block is in view, since each ask is a delivery to the conversation.
export const useShellGate = (command: MaybeRefOrGetter<string>, target: MaybeComputedElementRef): ShellGate => {
  const conversation = inject(ProseKeys.conversation, undefined);
  const presence = $presence();
  const verdict = ref<RuleCheck>();
  let asked = "";

  const ask = async (): Promise<void> => {
    const line = toValue(command);
    if (!conversation || presence.isOffline || asked === line) return;
    asked = line;
    verdict.value = await $fetch<RuleCheck>(`/api/sessions/${encodeURIComponent(conversation)}/rules/check`, {
      method: "POST",
      body: { command: line },
    }).catch(() => undefined);
  };

  useIntersectionObserver(target, ([entry]) => {
    if (entry?.isIntersecting) void ask();
  });

  return {
    warn: computed(() => {
      const check = verdict.value;
      if (!check?.answered || check.decision !== "deny" || !check.rule) return "";
      const place = check.place ? `, in ${SessionRules.places[check.place].name}` : "";
      return `${check.rule} in your Deny holds this one${place}.`;
    }),
  };
};
