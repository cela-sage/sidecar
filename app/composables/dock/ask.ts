import type { Terminal } from "@xterm/xterm";
import { clamp } from "es-toolkit";
import type { ShallowRef } from "vue";
import type { Suggestion } from "~~/shared/types/suggestion";
import { DockKey, useDockLine } from "./line.ts";

export type DockAskPhase =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "writing"; failure?: string }
  | { kind: "thinking"; abort: AbortController }
  | { kind: "confirming"; suggestion: Suggestion }
  | { kind: "noted"; suggestion: Suggestion };

export interface DockAskOptions {
  id: string;
  send: (data: string) => void;
  term: ShallowRef<Terminal | undefined>;
}

export interface DockAsking {
  close: () => void;
  edit: (line: string) => void;
  phase: Readonly<ShallowRef<DockAskPhase>>;
  recall: (step: -1 | 1) => void;
  submit: () => Promise<void>;
  take: (data: string) => boolean;
  text: Readonly<Ref<string>>;
}

type Take = (data: string) => boolean;

const TRIGGER = "?";
const CONTROLS = /\p{Cc}/gu;
const LINE_BREAKS = /\s*\n\s*/g;

const isAsk = (line: string): boolean => line.startsWith(TRIGGER) && !line.startsWith(`${TRIGGER}!`);

// A shell that can't take a paste as one piece runs it line by line, unless each line break comes in as a literal one.
const put = (term: Terminal, command: string): void => {
  if (term.modes.bracketedPasteMode || !command.includes("\n")) term.paste(command);
  else term.input(command.replaceAll("\n", `${DockKey.literal}\n`));
};

/** A line that starts with `?` is taken before the shell sees any of it, so it works the same in every shell. */
export const useDockAsk = ({ id, send, term }: DockAskOptions): DockAsking => {
  const { run: isAtPrompt } = useAction(api.dock.isAtPrompt);
  const { run: suggest } = useAction(api.dock.suggest);
  const line = useDockLine(term);
  const phase = shallowRef<DockAskPhase>({ kind: "idle" });
  const text = ref("");
  const asked: string[] = [];
  let recalled = 0;
  let held = "";

  const pass = (data: string): void => {
    if (!data) return;
    line.track(data);
    send(data);
  };

  const close = (): void => {
    phase.value = { kind: "idle" };
    text.value = "";
  };

  const edit = (next: string): void => {
    const one = next.replaceAll(LINE_BREAKS, " ").replaceAll(CONTROLS, "");
    text.value = one;
    phase.value = { kind: "writing" };
    if (isAsk(one)) return;
    close();
    pass(one);
  };

  const recall = (step: -1 | 1): void => {
    recalled = clamp(recalled + step, 0, asked.length);
    edit(asked[recalled] ?? TRIGGER);
  };

  const settle = (suggestion: Suggestion): void => {
    if (suggestion.rating === "danger") {
      phase.value = { kind: "confirming", suggestion };
      return;
    }
    close();
    if (!term.value) return;
    put(term.value, suggestion.command);
    if (!suggestion.runs) {
      phase.value = { kind: "noted", suggestion };
      return;
    }
    line.ran(suggestion.command);
    send(DockKey.enter);
  };

  const submit = async (): Promise<void> => {
    const words = text.value;
    const request = words.slice(TRIGGER.length).trim();
    if (!request) {
      close();
      return pass(`${words}${DockKey.enter}`);
    }
    const abort = new AbortController();
    phase.value = { kind: "thinking", abort };
    try {
      const suggestion = await suggest({ id, request, seen: [...line.seen], signal: abort.signal });
      if (abort.signal.aborted) return;
      asked.push(words);
      settle(suggestion);
    } catch (error) {
      if (!abort.signal.aborted)
        phase.value = { kind: "writing", failure: failLine(error, "Claude could not write a command") };
    }
  };

  const check = async (): Promise<void> => {
    phase.value = { kind: "checking" };
    held = TRIGGER;
    const isReady = await isAtPrompt(id).catch(() => false);
    if (!isReady) {
      close();
      return pass(held);
    }
    recalled = asked.length;
    const [first = "", ...rest] = held.split(DockKey.enter);
    edit(first);
    if (rest.length && isAsk(text.value)) void submit();
  };

  const takeIdle: Take = (data) => {
    if (data === TRIGGER && line.isEmpty() && term.value?.buffer.active.type === "normal") {
      void check();
      return true;
    }
    line.track(data);
    return false;
  };

  const takes: Record<DockAskPhase["kind"], Take> = {
    idle: takeIdle,
    checking: (data) => {
      held += data;
      return true;
    },
    writing: (data) => {
      if (data === DockKey.enter) void submit();
      else if (data === DockKey.escape || data === DockKey.interrupt || data === DockKey.killLine) close();
      else edit(text.value + data);
      return true;
    },
    thinking: (data) => {
      const now = phase.value;
      if (now.kind !== "thinking" || (data !== DockKey.escape && data !== DockKey.interrupt)) return true;
      now.abort.abort();
      phase.value = { kind: "writing" };
      return true;
    },
    confirming: (data) => {
      const now = phase.value;
      close();
      if (now.kind === "confirming" && term.value && data.toLowerCase() === "y") {
        put(term.value, now.suggestion.command);
      }
      return true;
    },
    noted: (data) => {
      close();
      return takeIdle(data);
    },
  };

  const take: Take = (data) =>
    phase.value.kind !== "idle" && TerminalPage.isReport(data) ? false : takes[phase.value.kind](data);

  onScopeDispose(() => phase.value.kind === "thinking" && phase.value.abort.abort());

  return { close, edit, phase, recall, submit, take, text };
};
