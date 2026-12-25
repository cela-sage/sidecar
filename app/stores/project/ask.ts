import { delay, lowerFirst } from "es-toolkit";
import type { ChiefAnswer, ChiefExchange } from "~/stores/project/chief";
import type { IconDraft } from "~/stores/project/icon";
import type { Reply } from "~/stores/project/replies";

/** The user's last message, over the prompt until it is answered. */
export interface ProjectMine {
  isGone: boolean;
  isRead: boolean;
  told: string;
}

type Work = (signal: AbortSignal) => Promise<ChiefAnswer | undefined>;

const BEAT = { answer: 2000, read: 380, start: 1100, typing: 1000 };
const TALK_MOST = 6;
const LOST = "that didn't go through. send it again?";

/** What the prompt under every step of onboarding does with what the user says. */
export const $projectAsk = defineStore(() => {
  const np = $newProject();
  const flow = $projectFlow();
  const chart = $projectChart();
  const folders = $projectFolders();
  const acts = $projectAct();
  const rules = $projectRule();
  const voices = $projectVoices();
  const replies = $projectReplies();
  const chief = $projectChief();
  const icons = $projectIcon();
  const claude = $setup();
  const setup = $setupScene();
  const text = ref("");
  const mine = ref<ProjectMine>();
  const said = ref<string>();
  const isTyping = ref(false);
  const isBusy = ref(false);
  const nods = ref(0);
  const caret = ref<{ at: number }>();
  let talk: ChiefExchange[] = [];
  let question: string | undefined;
  let stopper = new AbortController();

  const remember = (one: ChiefExchange): void => {
    talk = [...talk, one].slice(-TALK_MOST);
  };

  const settle = (answer?: ChiefAnswer): void => {
    if (mine.value) mine.value = { ...mine.value, isGone: true };
    isTyping.value = false;
    isBusy.value = false;
    icons.saying = undefined;
    said.value = answer?.text;
    replies.asked = answer?.replies;
    question = undefined;
  };

  /** What Chief of Staff answers stays in the talk, where what a lead says about its rules does not. */
  const reply = (answer: ChiefAnswer): void => {
    np.draft.talk = DraftTalk.said(np.draft.talk, { isMine: false, step: flow.step, text: answer.text });
    settle(answer);
  };

  /** Keeps the user's words in the talk, under what a change made by hand had asked them. */
  const keep = (told: string, isOn = false): void => {
    const { step } = flow;
    if (question) np.draft.talk = DraftTalk.said(np.draft.talk, { isMine: false, step, text: question });
    question = undefined;
    np.draft.talk = DraftTalk[isOn ? "once" : "said"](np.draft.talk, { isMine: true, isOn, step, text: told });
  };

  /** Stops whoever is still on what was said last. */
  const stop = (): void => {
    if (isBusy.value && mine.value) remember({ told: mine.value.told });
    stopper.abort();
    stopper = new AbortController();
    if (rules.open && rules.jobOf(rules.open)?.kind === "changing") rules.forget(rules.open);
  };

  /** Folds away what was said, and stops whoever is still on it. */
  const hush = (): void => {
    stop();
    settle();
  };

  // The last answer stands until the next one is on its way, or the step's first lines would be back in between.
  const hear = (told: string, isTyped: boolean): AbortSignal => {
    stop();
    isTyping.value = false;
    icons.saying = undefined;
    const { signal } = stopper;
    const later = (ms: number, run: () => void): void => {
      setTimeout(() => !signal.aborted && isBusy.value && run(), ms);
    };
    mine.value = { isGone: false, isRead: false, told };
    isBusy.value = true;
    later(BEAT.read, () => {
      mine.value = { isGone: false, isRead: true, told };
      nods.value += 1;
    });
    if (isTyped) later(BEAT.typing, () => (isTyping.value = true));
    return signal;
  };

  const have = async (told: string, work: Work): Promise<void> => {
    const signal = hear(told, true);
    keep(told);
    const answer = work(signal).catch((failure: unknown): ChiefAnswer => {
      if (!signal.aborted) text.value ||= told;
      return { isLost: true, text: failReason(failure) ?? LOST };
    });
    const [heard] = await Promise.all([answer, delay(BEAT.answer)]);
    if (signal.aborted) return;
    remember({ told, ...(heard ? { said: heard.text } : {}) });
    if (heard && !heard.isLost) return reply(heard);
    if (heard) np.draft.talk = DraftTalk.takenBack(np.draft.talk, told);
    settle(heard);
  };

  const press = async ({ pace, run, say }: Reply): Promise<void> => {
    if (pace === "now") {
      hush();
      return run?.();
    }
    const isTyped = pace === "typed";
    const signal = hear(say, isTyped);
    keep(say, !replies.asked);
    await delay(isTyped ? BEAT.answer : BEAT.start);
    await acts.filmed();
    if (signal.aborted) return;
    settle();
    run?.();
  };

  // A lead left with no team stays only if the user says so.
  const changed = (words: string): ChiefAnswer => {
    const { emptied } = chart;
    if (!emptied || flow.step !== "chart") return { text: words };
    const { id, lead } = emptied;
    return {
      replies: [
        { pace: "typed", run: () => reply({ text: chart.remove(id) ?? "" }), say: `Yes, drop ${lead}` },
        { pace: "typed", run: () => reply({ text: ChartSaid.kept(lead) }), say: `Keep ${lead}` },
      ],
      text: ChartSaid.alone(words, lead),
    };
  };

  /** An ask that names one plain change, which happens with no Claude in between. */
  const plain = (told: string): Work | undefined => {
    const { step } = flow;
    const change = step === "chart" ? chart.read(told) : undefined;
    if (change)
      return async () => {
        await delay(BEAT.answer);
        await acts.filmed();
        const words = chart.run(change);
        if (!words) return undefined;
        return change.kind === "undo" ? { text: words } : changed(words);
      };
    const picked = step === "voices" ? voices.read(told) : undefined;
    if (picked)
      return async () => {
        const { lead, voice } = picked;
        await delay(BEAT.read);
        voices.give(voice, lead?.id);
        return { text: ChartSaid.voiced(voice, lead?.lead) };
      };
    if (step === "folders" || step === "reading")
      return async (signal) => {
        const words = await folders.tell(told);
        return words ? { text: words } : chief.ask({ signal, talk, told });
      };
    if (step !== "name") return undefined;
    if (FaceAsks.isLogo(told)) return async (signal) => ({ text: "found it 👌", ...(await acts.findLogo(signal)) });
    const name = FaceAsks.nameOf(told);
    if (!name) return undefined;
    return async () => {
      await delay(BEAT.answer);
      np.setName(name);
      return { text: `${name}, love it` };
    };
  };

  const tellLead = async (id: string, told: string): Promise<void> => {
    const signal = hear(told, false);
    said.value = undefined;
    await rules.change(id, told);
    if (signal.aborted) return;
    const job = rules.jobOf(id);
    if (job?.kind === "failed") {
      text.value ||= told;
      rules.forget(id);
      return settle({ text: LOST });
    }
    if (job?.kind !== "proposed" || job.text.trim() !== rules.storedOf(id).trim()) return settle();
    rules.forget(id);
    settle({ text: "that's how i work already" });
  };

  const tellVoice = async (id: string, told: string): Promise<void> => {
    hush();
    const { signal } = stopper;
    await voices.change(told, id).catch(() => {
      if (signal.aborted) return;
      text.value ||= told;
      said.value = LOST;
    });
  };

  // Nothing said about Claude Code is about the project, so it stays out of the talk.
  const tellSetup = async (told: string): Promise<void> => {
    const signal = hear(told, true);
    const answer = setup.tell(told).catch((error: unknown) => {
      if (!signal.aborted) text.value ||= told;
      return setup.refusalOf(error);
    });
    const [words] = await Promise.all([answer, delay(BEAT.answer)]);
    if (!signal.aborted) settle(words ? { text: words } : undefined);
  };

  const drawn = (draft: IconDraft, say: string): Promise<void> =>
    have(say, async (signal) => ({ text: "there you go", ...(await acts.draw({ ...draft, signal })) }));

  const act = (reply: Reply): Promise<void> => {
    const { does, draws, say } = reply;
    if (draws) return drawn(draws, say);
    if (!does) return press(reply);
    return have(say, async (signal) => {
      await delay(BEAT.answer);
      const words = await acts.make(does, signal);
      return words ? changed(words) : undefined;
    });
  };

  // Words about every lead are for Chief of Staff, also while one of them is open.
  const send = async (told: string): Promise<void> => {
    if (!told) return;
    const heard = replies.heard(told);
    if (heard) return act({ ...heard, say: told });
    if (flow.step === "setup") return tellSetup(told);
    if (rules.open) return tellLead(rules.open, told);
    const run = plain(told);
    if (flow.step === "voices" && voices.open && !run && !DraftVoices.isForAll(told))
      return tellVoice(voices.open, told);
    voices.close();
    await have(told, run ?? ((signal) => chief.ask({ signal, talk, told })));
  };

  /** Sends one of the replies on offer, in the user's own voice. */
  const answer = async (offer: Reply): Promise<void> => {
    const { name } = np.draft;
    const say = offer.say.startsWith(name.trim() || " ") ? offer.say : lowerFirst(offer.say);
    return replies.isKnown(offer) ? act({ ...offer, say }) : send(say);
  };

  /** Draws the icon the user looked for and did not find. */
  const draw = (id: string, told: string): Promise<void> =>
    drawn({ id, says: `${told}, coming up`, told }, `draw ${told}`);

  /** Puts most of an ask in the prompt, for the user to finish where the caret stands. */
  const begin = (words: string, at = words.length): void => {
    hush();
    text.value = words;
    caret.value = { at };
  };

  /** Says what a press just changed. The change can be seen, so it is no part of the talk unless it asks something. */
  const made = (answer?: string): void => {
    hush();
    const words = answer ?? chart.note;
    if (!words) return;
    const now = answer ? changed(answer) : { text: words };
    settle(now);
    if (!now.replies) return;
    remember({ said: now.text, told: "(a change made on the chart itself)" });
    question = now.text;
  };

  /** Brings back what the last change took. */
  const undo = (): void => {
    hush();
    if (np.undo()) settle({ text: ChartSaid.BACK });
  };

  // What was said belongs to the step it was said on, and Reading goes on to the chart by itself.
  const onStep = (now: unknown, was?: string): void => {
    if (was !== "reading") hush();
    if (now === "reading") talk = [];
    voices.close();
    rules.close();
  };
  watch(() => flow.step, onStep);
  const onOpen = (): void => {
    if (!isBusy.value) hush();
  };
  watch([() => rules.open, () => voices.open, () => claude.scene], onOpen);

  return { answer, begin, caret, draw, hush, isBusy, isTyping, made, mine, nods, said, send, text, undo };
});
