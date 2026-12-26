import { useIntersectionObserver, type MaybeComputedElementRef } from "@vueuse/core";
import type { ComputedRef } from "vue";
import type { RuleCheck } from "~~/shared/types/permission";

export interface ShellGateOptions {
  command: () => string;
  conversation: () => string;
  target: MaybeComputedElementRef;
}

export interface ShellGate {
  warn: ComputedRef<string>;
}

// Asked only while the card is in view, since each ask is a delivery to the conversation.
export const useShellGate = ({ command, conversation, target }: ShellGateOptions): ShellGate => {
  const sidecar = $sidecar();
  const verdict = ref<RuleCheck>();
  const { run: check } = useAction(api.permission.check);
  let asked = "";

  const ask = async (): Promise<void> => {
    const line = command();
    if (asked === line || isOffline(sidecar.sessions, conversation())) return;
    asked = line;
    verdict.value = await check(conversation(), line).catch(() => undefined);
  };

  useIntersectionObserver(target, ([entry]) => {
    if (entry?.isIntersecting) void ask();
  });

  return {
    warn: computed(() => {
      const said = verdict.value;
      if (!said?.answered || said.decision !== "deny" || !said.rule) return "";
      const place = said.place ? `, in ${SessionRules.places[said.place].name}` : "";
      return `${said.rule} in your Deny holds this one${place}.`;
    }),
  };
};
