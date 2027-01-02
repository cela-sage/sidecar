import { delay, lowerFirst } from "es-toolkit";
import { $acts } from "./acts.ts";
import { $chart } from "../chart.ts";
import { $chiefTalk, type ChiefAnswer } from "./chief.ts";
import { $creation } from "../creation.ts";
import { $editor } from "../editor.ts";
import { $flow } from "../flow.ts";
import { $folders } from "../folders.ts";
import { $kept } from "./kept.ts";
import { $replies, type Reply } from "./replies.ts";
import { $rules } from "../rules.ts";
import { $voices } from "../voices.ts";

export interface ProjectMine {
  isGone: boolean;
  isRead: boolean;
  told: string;
}

type Work = (signal: AbortSignal) => Promise<ChiefAnswer | undefined>;

const BEAT = { answer: 2000, read: 380, start: 1100, typing: 1000 };

export const $ask = defineStore(() => {
  const editor = $editor();
  const flow = $flow();
  const chart = $chart();
  const creation = $creation();
  const folders = $folders();
  const acts = $acts();
  const rules = $rules();
  const voices = $voices();
  const replies = $replies();
  const chief = $chiefTalk();
  const kept = $kept();
  const { scene, status } = $setup();
  const text = ref("");
  const mine = ref<ProjectMine>();
  const said = ref<string>();
  const isTyping = ref(false);
  const isBusy = ref(false);
  const nods = ref(0);
  const caret = ref<{ at: number }>();
  let stopper = new AbortController();

  const stock = computed(() => ChiefSaid.at(flow.step));
  const reasonOf = (failure: unknown): string => {
    const reason = failReason(failure);
    return reason ? ChiefSaid.written(reason, flow.step) : stock.value.lost;
  };

  const settle = (answer?: ChiefAnswer): void => {
    if (mine.value) mine.value = { ...mine.value, isGone: true };
    isTyping.value = false;
    isBusy.value = false;
    chief.quiet();
    said.value = answer?.text;
    replies.asked = answer?.replies;
    kept.answered();
  };

  const reply = (answer: ChiefAnswer): void => {
    kept.say(answer.text);
    settle(answer);
  };

  const stop = (): void => {
    if (isBusy.value && mine.value) kept.remember({ told: mine.value.told });
    stopper.abort();
    stopper = new AbortController();
    if (rules.open && rules.jobOf(rules.open)?.kind === "changing") rules.forget(rules.open);
  };

  const hush = (): void => {
    stop();
    settle();
  };

  // The last answer stands until the next one is on its way, or the step's first lines would be back in between.
  const hear = (told: string, isTyped: boolean): AbortSignal => {
    stop();
    isTyping.value = false;
    chief.quiet();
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
    kept.tell(told);
    const answer = work(signal).catch((failure: unknown): ChiefAnswer => {
      if (!signal.aborted) text.value ||= told;
      return { isLost: true, text: reasonOf(failure) };
    });
    const [heard] = await Promise.all([answer, delay(BEAT.answer)]);
    if (signal.aborted) return;
    kept.remember({ told, ...(heard ? { said: heard.text } : {}) });
    if (heard && !heard.isLost) return reply(heard);
    if (heard) kept.takeBack(told);
    settle(heard);
  };

  const press = async ({ pace, run, say }: Reply): Promise<void> => {
    if (pace === "now") {
      hush();
      return run?.();
    }
    const isTyped = pace === "typed";
    const signal = hear(say, isTyped);
    kept.tell(say, !replies.asked);
    await delay(isTyped ? BEAT.answer : BEAT.start);
    await acts.filmed();
    if (signal.aborted) return;
    settle();
    run?.();
  };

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

  const naming = (told: string): Work | undefined => {
    if (FaceAsks.isLogo(told)) return (signal) => chief.findLogo({ signal, talk: kept.recent, told });
    const name = FaceAsks.nameOf(told);
    if (!name) return undefined;
    return async () => {
      await delay(BEAT.answer);
      editor.setName(name);
      return { text: `${name}, love it` };
    };
  };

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
        return words ? { text: words } : chief.ask({ signal, talk: kept.recent, told });
      };
    return step === "name" ? naming(told) : undefined;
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
      return settle({ text: stock.value.lost });
    }
    if (job?.kind !== "proposed" || job.text.trim() !== rules.storedOf(id).trim()) return settle();
    rules.forget(id);
    settle({ text: "That's how I work already." });
  };

  const tellVoice = async (id: string, told: string): Promise<void> => {
    hush();
    const { signal } = stopper;
    await voices.change(told, id).catch(() => {
      if (signal.aborted) return;
      text.value ||= told;
      said.value = stock.value.lost;
    });
  };

  const tellOwn = async (told: string): Promise<void> => {
    const voice = DraftVoices.named(told);
    if (!voice) return tellVoice(ProjectDrafts.PROJECT, told);
    hush();
    voices.pick(ProjectDrafts.PROJECT, voice);
  };

  const tellSetup = async (told: string): Promise<void> => {
    const signal = hear(told, true);
    const asked = status.scene;
    const answer = scene.tell(told).catch((error: unknown) => {
      if (!signal.aborted) text.value ||= told;
      return scene.refusalOf(error);
    });
    const [words] = await Promise.all([answer, delay(BEAT.answer)]);
    if (!signal.aborted) settle(words && status.scene === asked ? { text: words } : undefined);
  };

  const redo = (say: string, work: NonNullable<Reply["again"]>): Promise<void> =>
    have(say, async (signal) => ({ text: stock.value.done, ...(await work(signal)) }));

  const act = (reply: Reply): Promise<void> => {
    const { again, does, say } = reply;
    if (again) return redo(say, again);
    if (!does) return press(reply);
    return have(say, async (signal) => {
      await delay(BEAT.answer);
      const words = await acts.make(does, signal);
      return words ? changed(words) : undefined;
    });
  };

  const send = async (told: string): Promise<void> => {
    if (!told) return;
    const heard = replies.heard(told);
    if (heard) return act({ ...heard, say: told });
    if (flow.step === "setup") return tellSetup(told);
    if (creation.isMet) return tellOwn(told);
    const on = FaceAsks.isFace(told) ? (rules.open ?? voices.open) : undefined;
    if (rules.open && !on) return tellLead(rules.open, told);
    const run = plain(told);
    if (flow.step === "voices" && voices.open && !run && !on && !DraftVoices.isForAll(told))
      return tellVoice(voices.open, told);
    voices.close();
    await have(told, run ?? ((signal) => chief.ask({ on, signal, talk: kept.recent, told })));
  };

  const answer = async (offer: Reply): Promise<void> => {
    const { name } = editor.draft;
    const say = offer.say.startsWith(name.trim() || " ") ? offer.say : lowerFirst(offer.say);
    return replies.isKnown(offer) ? act({ ...offer, say }) : send(say);
  };

  const draw = (id: string, told: string): Promise<void> =>
    redo(`draw ${told}`, (signal) => acts.draw({ id, says: `${told}, coming up`, signal, told }));

  const begin = (words: string, at = words.length): void => {
    hush();
    text.value = words;
    caret.value = { at };
  };

  const made = (answer?: string): void => {
    hush();
    const words = answer ?? chart.note;
    if (!words) return;
    const now = answer ? changed(answer) : { text: words };
    settle(now);
    if (now.replies) kept.ask(now.text);
  };

  const undo = (): void => {
    hush();
    if (editor.undo()) settle({ text: ChartSaid.BACK });
  };

  const onStep = (now: unknown, was?: string): void => {
    if (was !== "reading") hush();
    if (now === "reading") kept.forget();
    voices.close();
    rules.close();
  };
  watch(() => flow.step, onStep);
  const onOpen = (): void => {
    if (!isBusy.value) hush();
  };
  watch([() => rules.open, () => voices.open, () => status.scene], onOpen);

  return { answer, begin, caret, draw, hush, isBusy, isTyping, made, mine, nods, said, send, text, undo };
});
