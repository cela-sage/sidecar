import { useTimeoutFn, watchDebounced } from "@vueuse/core";
import type { Ref } from "vue";
import type { RuleAnswer } from "~/utils/permission";

export interface RuleTestOptions {
  conversation: string;
  modeName: () => string;
}

export interface RuleTest {
  answer: Ref<RuleAnswer | undefined>;
  /** Asks again once a rule that was just written has reached the session. */
  askOnceLanded: () => void;
  command: Ref<string>;
}

const ASK_AFTER_MS = 300;
/** A running session reads a rule from the file about 2 seconds after the write, and later on a busy machine. */
const LANDS_MS = [2500, 6000];

/** Would this command run? The session's own rules answer. */
export const useRuleTest = ({ conversation, modeName }: RuleTestOptions): RuleTest => {
  const sidecar = $sidecar();
  const { rules } = $permission();
  const command = ref("");
  const answer = ref<RuleAnswer>();

  const answerTo = async (asked: string): Promise<RuleAnswer | undefined> => {
    if (!asked) return undefined;
    if (isOffline(sidecar.sessions, conversation)) return SessionRules.offline;
    return SessionRules.answerOf(await rules.check(conversation, asked), modeName());
  };

  const ask = async (): Promise<void> => {
    const asked = command.value.trim();
    const got = await answerTo(asked);
    if (command.value.trim() === asked) answer.value = got;
  };

  const landings = LANDS_MS.map((after) => useTimeoutFn(ask, after, { immediate: false }));

  const askOnceLanded = (): void => {
    for (const landing of landings) landing.start();
  };

  watchDebounced(command, ask, { debounce: ASK_AFTER_MS });

  return { answer, askOnceLanded, command };
};
