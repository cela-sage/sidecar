import { useIntersectionObserver, type MaybeComputedElementRef } from "@vueuse/core";
import type { RuleCheck } from "~~/shared/types/permission";

export interface ShellGateOptions {
  commands: () => string[];
  conversation: () => string;
  target: MaybeComputedElementRef;
}

export interface ShellGate {
  warnOf: (command: string) => string;
}

// Asked only while the card is in view, since each ask is a delivery to the conversation.
export const useShellGate = ({ commands, conversation, target }: ShellGateOptions): ShellGate => {
  const sidecar = $sidecar();
  const verdicts = ref<Record<string, RuleCheck | undefined>>({});
  const { run: check } = useAction(api.permission.check);

  const ask = async (command: string): Promise<void> => {
    if (command in verdicts.value || isOffline(sidecar.sessions, conversation())) return;
    verdicts.value[command] = undefined;
    verdicts.value[command] = await check(conversation(), command).catch(() => undefined);
  };

  useIntersectionObserver(target, ([entry]) => {
    if (entry?.isIntersecting) for (const command of commands()) void ask(command);
  });

  return {
    warnOf: (command) => {
      const said = verdicts.value[command];
      if (!said?.answered || said.decision !== "deny" || !said.rule) return "";
      const place = said.place ? `, in ${SessionRules.places[said.place].name}` : "";
      return `${said.rule} in your Deny holds this one${place}.`;
    },
  };
};
