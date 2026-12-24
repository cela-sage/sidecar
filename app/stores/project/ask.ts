import { until } from "@vueuse/core";
import { Chief, type ChiefAct, type ChiefLine } from "~~/shared/utils/project";
import type { IconDraft } from "~/stores/project/icon";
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

type Of<K extends ChiefAct["kind"]> = Extract<ChiefAct, { kind: K }>;
type Work = (signal: AbortSignal) => Promise<string | undefined>;

const BEAT = { answer: 2000, read: 380, start: 1100, typing: 1000 };
const NAMED = /^(?:(?:let'?s\s+)?(?:call|name)\s+it\s+(.+)|(.+)\s+it\s+is)$/i;
const TALK_MOST = 6;
// A change is drawn before the next one lands, so an ask that makes several is seen as each of them.
const APART_MS = 420;
const LOST = "that didn't go through. send it again?";

const loose = (text: string): string => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** What the prompt under every step of onboarding does with what the user says. */
export const $projectAsk = defineStore(() => {
  const np = $newProject();
  const flow = $projectFlow();
  const chart = $projectChart();
  const folders = $projectFolders();
  const icons = $projectIcon();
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

  const settle = (answer?: string): void => {
    if (mine.value) mine.value = { ...mine.value, isGone: true };
    isTyping.value = false;
    isBusy.value = false;
    said.value = answer;
  };

  /** Folds away what was said, and stops whoever is still on it. */
  const hush = (): void => {
    if (isBusy.value && mine.value) remember({ told: mine.value.told });
    stopper.abort();
    stopper = new AbortController();
    if (rules.open && rules.jobOf(rules.open)?.kind === "changing") rules.forget(rules.open);
    settle();
  };

  const hear = (told: string, isTyped: boolean): AbortSignal => {
    hush();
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

  // What is asked while the ink still runs is answered after it, so nothing on the stage is cut short.
  const filmed = async (): Promise<void> => {
    await nextTick();
    if (flow.filming) await until(() => flow.filming).toBeUndefined();
  };

  const have = async (told: string, work: Work): Promise<void> => {
    const signal = hear(told, true);
    const answer = work(signal).catch((failure: unknown) => {
      if (!signal.aborted) text.value ||= told;
      return failReason(failure) ?? LOST;
    });
    const [heard] = await Promise.all([answer, wait(BEAT.answer)]);
    if (signal.aborted) return;
    remember({ told, ...(heard ? { said: heard } : {}) });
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
    await filmed();
    if (signal.aborted) return;
    settle();
    run?.();
  };

  const face = ({ name, tag }: Of<"project">): void => {
    if (name) np.setName(name);
    if (tag) np.setToken(tag);
  };

  const drawFor = async (draft: IconDraft): Promise<void> => icons.setDraft(draft.id, await icons.drawDraft(draft));

  const iconOf = (name: string): string => rules.named(name) ?? ProjectDrafts.PROJECT;

  // Only a lead's rules have a card to show a suggestion in, so any other rule takes it at once.
  const changeRule = async ({ name, told }: Of<"rule">): Promise<void> => {
    const id = rules.named(name);
    if (!id) return;
    const isLead = chart.domains.some((one) => one.id === id);
    if (isLead && flow.step === "chart") rules.show(id);
    await rules.change(id, told);
    if (rules.open !== id) rules.keep(id);
  };

  const act = async (line: ChiefAct, { ask, signal }: { ask: symbol; signal: AbortSignal }): Promise<void> => {
    if (line.kind === "say") return;
    if (line.kind === "folder") return void (await folders.find(line.name));
    if (line.kind === "project") return face(line);
    if (line.kind === "rule") return changeRule(line);
    if (line.kind === "voice") return voices.change(line.told, line.name && rules.named(line.name));
    if (line.kind === "draw") return drawFor({ id: iconOf(line.name), signal, told: line.told });
    if (line.kind === "icon") {
      const { icon, name } = line;
      return NameIcon.isIcon(icon) ? np.editFor(ask, () => icons.setDraft(iconOf(name), icon)) : undefined;
    }
    if (line.kind === "leave") {
      const path = folders.named(line.name);
      return path ? void (await folders.leave(path)) : undefined;
    }
    await filmed();
    const isMade = np.editFor(ask, () => chart.run(line));
    if (isMade && flow.step === "chart" && !Motion.isReduced()) await wait(APART_MS);
  };

  const askChief = async (told: string, signal: AbortSignal): Promise<string | undefined> => {
    const { domains, folders: paths, icon, name, proposalId, summary, token } = np.draft;
    const body = {
      current: ProjectDrafts.namesOf(domains),
      folders: paths,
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
    let answer: string | undefined;
    const onLine = async (line: ChiefLine): Promise<void> => {
      if (line.kind === "failed") return failWith(line.failure);
      if (line.kind === "say") answer = line.text;
      else if (line.kind !== "done" && !signal.aborted) await act(line, { ask, signal });
    };
    await jsonLines(stream, { onLine, shape: Chief.Line, signal });
    await filmed();
    return answer;
  };

  /** An ask that names one plain change, which happens with no Claude in between. */
  const plain = (told: string): Work | undefined => {
    const { step } = flow;
    const change = step === "chart" ? chart.read(told) : undefined;
    if (change)
      return async () => {
        await wait(BEAT.answer);
        await filmed();
        return chart.run(change);
      };
    if (step === "folders" || step === "reading")
      return async (signal) => (await folders.tell(told)) ?? (await askChief(told, signal));
    const [, called, named] = (step === "name" && NAMED.exec(told)) || [];
    const name = (called ?? named)?.replace(/[.!]+$/, "").trim();
    if (!name) return undefined;
    return async () => {
      await wait(BEAT.answer);
      np.setName(name);
      return `${name}, love it`;
    };
  };

  const tellLead = async (id: string, told: string): Promise<void> => {
    const signal = hear(told, false);
    await rules.change(id, told);
    if (signal.aborted) return;
    const job = rules.jobOf(id);
    if (job?.kind === "failed") {
      text.value ||= told;
      rules.forget(id);
      return settle(LOST);
    }
    if (job?.kind !== "proposed" || job.text.trim() !== rules.storedOf(id).trim()) return settle();
    rules.forget(id);
    settle("that's how i work already");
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
      await drawFor({ id, signal, told });
      return "there you go";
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
    said.value = answer ?? chart.note;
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
