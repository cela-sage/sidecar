import type { ChiefExchange } from "./chief.ts";
import { $editor } from "../editor.ts";
import { $flow } from "../flow.ts";

const RECENT_MOST = 6;

export const $kept = defineStore(() => {
  const editor = $editor();
  const flow = $flow();
  const recent = ref<ChiefExchange[]>([]);
  let question: string | undefined;

  const remember = (one: ChiefExchange): void => {
    recent.value = [...recent.value, one].slice(-RECENT_MOST);
  };

  const say = (text: string): void => {
    editor.draft.talk = DraftTalk.said(editor.draft.talk, { isMine: false, step: flow.step, text });
  };

  const tell = (told: string, isOn = false): void => {
    if (question) say(question);
    question = undefined;
    const line = { isMine: true, isOn, step: flow.step, text: told };
    editor.draft.talk = DraftTalk[isOn ? "once" : "said"](editor.draft.talk, line);
  };

  const takeBack = (told: string): void => {
    editor.draft.talk = DraftTalk.takenBack(editor.draft.talk, told);
  };

  const ask = (text: string): void => {
    remember({ said: text, told: "(a change made on the chart itself)" });
    question = text;
  };

  const answered = (): void => {
    question = undefined;
  };

  const forget = (): void => {
    recent.value = [];
  };

  return { answered, ask, forget, recent, remember, say, takeBack, tell };
});
