import { Chief, type ChiefLine } from "~~/shared/utils/project";
import type { Reply } from "~/stores/project/replies";

interface Exchange {
  said?: string;
  told: string;
}

/** The user's last message, over the prompt until it is answered. */
export interface ProjectMine {
  isGone: boolean;
  isRead: boolean;
  told: string;
}

/** What is said back. One that asks something holds what answers it, or nothing when any words do. */
interface Answer {
  text: string;
  replies?: Reply[];
}

type Work = (signal: AbortSignal) => Promise<Answer | undefined>;

const BEAT = { answer: 2000, read: 380, start: 1100, typing: 1000 };
const NAMED = /^(?:(?:let'?s\s+)?(?:call|name)\s+it\s+(.+)|(.+)\s+it\s+is)$/i;
const TALK_MOST = 6;
const LOST = "that didn't go through. send it again?";

const loose = (text: string): string => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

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
  const text = ref("");
  const mine = ref<ProjectMine>();
  const said = ref<string>();
  const isTyping = ref(false);
  const isBusy = ref(false);
  const nods = ref(0);
  const caret = ref<{ at: number }>();
  let talk: Exchange[] = [];
  let stopper = new AbortController();

  const remember = (one: Exchange): void => {
    talk = [...talk, one].slice(-TALK_MOST);
  };

  const settle = (answer?: Answer): void => {
    if (mine.value) mine.value = { ...mine.value, isGone: true };
    isTyping.value = false;
    isBusy.value = false;
    said.value = answer?.text;
    replies.asked = answer?.replies;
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
    const answer = work(signal).catch((failure: unknown) => {
      if (!signal.aborted) text.value ||= told;
      return { text: failReason(failure) ?? LOST };
    });
    const [heard] = await Promise.all([answer, wait(BEAT.answer)]);
    if (signal.aborted) return;
    remember({ told, ...(heard ? { said: heard.text } : {}) });
    settle(heard);
  };

  const press = async ({ pace, run, say }: Reply): Promise<void> => {
    if (pace === "now") {
      hush();
      return run?.();
    }
    const isTyped = pace === "typed";
    const signal = hear(say, isTyped);
    await wait(isTyped ? BEAT.answer : BEAT.start);
    await acts.filmed();
    if (signal.aborted) return;
    settle();
    run?.();
  };

  // What Chief of Staff offers to press is said back in the user's own words, and a question can come with nothing to press.
  const spoken = ({ replies: offers = [], text: words }: Extract<ChiefLine, { kind: "say" }>): Answer => {
    const isAsking = offers.length > 0 || words.endsWith("?");
    return { text: words, ...(isAsking ? { replies: offers.map((say): Reply => ({ pace: "typed", say })) } : {}) };
  };

  const askChief = async (told: string, signal: AbortSignal): Promise<Answer | undefined> => {
    const { domains, folders: paths, icon, name, proposalId, summary, token } = np.draft;
    const body = {
      current: ProjectDrafts.namesOf(domains),
      folders: paths,
      gone: np.gone,
      leads: domains.map(({ lead, name: domain, texts }) => ({
        domain,
        name: lead,
        ...(texts ? { text: DraftVoices.lineOf(texts) } : {}),
      })),
      name,
      step: flow.step,
      summary,
      tag: token,
      talk,
      told,
      ...(icon ? { icon } : {}),
      ...(proposalId ? { proposal: proposalId } : {}),
    };
    const stream = await $fetch<ReadableStream<Uint8Array>, string>("/api/projects/ask", {
      body,
      method: "POST",
      responseType: "stream",
      signal,
    });
    const ask = Symbol(told);
    let answer: Answer | undefined;
    const onLine = async (line: ChiefLine): Promise<void> => {
      if (line.kind === "failed") return failWith(line.failure);
      if (line.kind === "say") answer = spoken(line);
      else if (line.kind !== "done" && !signal.aborted) await acts.run(line, { ask, signal });
    };
    await jsonLines(stream, { onLine, shape: Chief.Line, signal });
    await acts.filmed();
    return answer;
  };

  // A lead left with no team stays only if the user says so.
  const changed = (words: string): Answer => {
    const { emptied } = chart;
    if (!emptied || flow.step !== "chart") return { text: words };
    const { id, lead } = emptied;
    return {
      replies: [
        { pace: "typed", run: () => made(chart.remove(id)), say: `Yes, drop ${lead}` },
        { pace: "typed", run: () => settle({ text: ChartSaid.kept(lead) }), say: `Keep ${lead}` },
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
        await wait(BEAT.answer);
        await acts.filmed();
        const words = chart.run(change);
        if (!words) return undefined;
        return change.kind === "undo" ? { text: words } : changed(words);
      };
    if (step === "folders" || step === "reading")
      return async (signal) => {
        const words = await folders.tell(told);
        return words ? { text: words } : askChief(told, signal);
      };
    const [, called, named] = (step === "name" && NAMED.exec(told)) || [];
    const name = (called ?? named)?.replace(/[.!]+$/, "").trim();
    if (!name) return undefined;
    return async () => {
      await wait(BEAT.answer);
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

  const send = async (told: string): Promise<void> => {
    if (!told) return;
    const reply = replies.heard(told);
    if (reply) return press({ ...reply, say: told });
    if (rules.open) return tellLead(rules.open, told);
    if (flow.step === "voices" && voices.open) return tellVoice(voices.open, told);
    await have(told, plain(told) ?? ((signal) => askChief(told, signal)));
  };

  /** Sends one of the replies on offer, in the user's own voice. */
  const answer = async (reply: Reply): Promise<void> => {
    const { name } = np.draft;
    const say = reply.say.startsWith(name.trim() || " ") ? reply.say : loose(reply.say);
    return reply.run ? press({ ...reply, say }) : send(say);
  };

  /** Draws the icon the user looked for and did not find. */
  const draw = (id: string, told: string): Promise<void> =>
    have(`draw ${told}`, async (signal) => {
      await acts.draw({ id, signal, told });
      return { text: "there you go" };
    });

  /** Puts most of an ask in the prompt, for the user to finish where the caret stands. */
  const begin = (words: string, at = words.length): void => {
    hush();
    text.value = words;
    caret.value = { at };
  };

  /** Says what a press just changed. */
  const made = (answer?: string): void => {
    hush();
    if (!answer) return settle(chart.note ? { text: chart.note } : undefined);
    const now = changed(answer);
    if (now.replies) remember({ said: now.text, told: "(a change made on the chart itself)" });
    settle(now);
  };

  /** Brings back what the last change took. */
  const undo = (): void => {
    hush();
    if (np.undo()) said.value = ChartSaid.BACK;
  };

  // What was said belongs to the step it was said on, and Reading goes on to the chart by itself.
  const onStep = (_: unknown, was?: string): void => {
    if (was !== "reading") hush();
    voices.close();
    rules.close();
  };
  watch(() => flow.step, onStep);
  const onOpen = (): void => {
    if (!isBusy.value) hush();
  };
  watch([() => rules.open, () => voices.open], onOpen);

  return { answer, begin, caret, draw, hush, isBusy, isTyping, made, mine, nods, said, send, text, undo };
});
