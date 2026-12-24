import { Chief, type ChiefAct, type ChiefLine } from "~~/shared/utils/project";
import type { IconDraft } from "~/stores/project/icon";
import type { FlowStep } from "~/utils/project";

/** What the user said to Chief of Staff, and what it answered once it has. */
export interface ProjectExchange {
  told: string;
  said?: string;
}

type Of<K extends ChiefAct["kind"]> = Extract<ChiefAct, { kind: K }>;

const HINTS: Partial<Record<FlowStep, string>> = {
  domains: "Ask Chief of Staff anything, or to change a domain",
  folders: "Ask Chief of Staff anything, or to find a folder",
  name: "Ask Chief of Staff for another name, or to draw an icon",
  reading: "Ask Chief of Staff anything while it reads",
  teams: "Ask Chief of Staff anything, or to change a team",
};
const LEAVE_OUT = /^(?:please\s+)?(?:leave out|leave|remove|drop|delete|skip|ignore|without)\s+(?:the\s+)?/i;
const TALK_MOST = 6;
// A change is drawn before the next one lands, so an ask that makes several is seen as each of them.
const APART_MS = { domains: 1100, teams: 420 };

const plainOf = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** What the prompt under every step of onboarding does with what the user says to Chief of Staff. */
export const $projectAsk = defineStore(() => {
  const np = $newProject();
  const flow = $projectFlow();
  const chart = $projectChart();
  const icons = $projectIcon();
  const rules = $projectRule();
  const text = ref("");
  const refusal = ref<string>();
  const exchange = ref<ProjectExchange>();
  const isBusy = ref(false);
  let talk: ProjectExchange[] = [];
  let stopper: AbortController | undefined;

  const openRule = computed(() => {
    const { open } = rules;
    if (!open) return undefined;
    const found = chart.find(open.id);
    return { id: open.id, name: (found?.team ?? found?.domain)?.name ?? np.draft.name };
  });
  const placeholder = computed(() =>
    openRule.value
      ? `Ask Chief of Staff to change ${openRule.value.name}'s rules`
      : (HINTS[flow.step ?? "folders"] ?? ""),
  );
  const error = computed(() => refusal.value ?? (chart.naming ? undefined : chart.note));

  const folderNamed = (said: string): string | undefined => {
    const asked = plainOf(said.replace(LEAVE_OUT, ""));
    return np.scanned.find(({ name }) => asked.includes(plainOf(name)))?.path;
  };

  const findFolder = async (said: string): Promise<void> => {
    const body = { folders: np.draft.folders, text: said };
    const { path } = await $fetch<{ path: string }>("/api/projects/find", { body, method: "POST" });
    await np.addFolders([path]);
  };

  const leaveFolder = async (path: string): Promise<void> => {
    np.removeFolder(path);
    if (flow.step === "reading") await flow.goTo("folders");
  };

  const isFound = async (said: string): Promise<boolean> => {
    const count = np.draft.folders.length;
    await findFolder(said).catch(() => undefined);
    return np.draft.folders.length > count;
  };

  // An ask that names one plain change happens at once, with no Claude in between.
  const isPlain = async (said: string): Promise<boolean> => {
    const { step } = flow;
    if (openRule.value) return false;
    if (step === "domains" || step === "teams") return chart.ask(said, step === "teams");
    if (step !== "folders" && step !== "reading") return false;
    const left = LEAVE_OUT.test(said) ? folderNamed(said) : undefined;
    if (!left) return step === "folders" && isFound(said);
    await leaveFolder(left);
    return true;
  };

  const face = ({ name, tag }: Of<"project">): void => {
    if (name) np.setName(name);
    if (tag) np.setToken(tag);
  };

  const drawFor = async (draft: IconDraft): Promise<void> => icons.setDraft(draft.id, await icons.drawDraft(draft));

  const iconOf = (name: string): string => rules.named(name) ?? ProjectDrafts.PROJECT;

  const changeRule = async ({ name, told }: Of<"rule">): Promise<void> => {
    const id = rules.named(name) ?? openRule.value?.id;
    if (!id) return;
    if (rules.open?.id !== id) rules.show(id);
    await rules.change(id, told);
  };

  const act = async (line: ChiefAct, { ask, signal }: { ask: symbol; signal: AbortSignal }): Promise<void> => {
    const { step } = flow;
    if (line.kind === "say") {
      if (exchange.value) exchange.value = { ...exchange.value, said: line.text };
      return;
    }
    if (line.kind === "folder") return findFolder(line.name);
    if (line.kind === "project") return face(line);
    if (line.kind === "rule") return changeRule(line);
    if (line.kind === "draw") return drawFor({ id: iconOf(line.name), signal, told: line.told });
    if (line.kind === "icon") {
      const { icon, name } = line;
      return NameIcon.isIcon(icon) ? np.editFor(ask, () => icons.setDraft(iconOf(name), icon)) : undefined;
    }
    if (line.kind === "leave") {
      const path = folderNamed(line.name);
      return path ? leaveFolder(path) : undefined;
    }
    const isMade = np.editFor(ask, () => chart.run(line, step === "teams"));
    if (isMade && (step === "domains" || step === "teams") && !Motion.isReduced()) await wait(APART_MS[step]);
  };

  const askChief = async (told: string, signal: AbortSignal): Promise<void> => {
    const { domains, folders, icon, name, proposalId, summary, token } = np.draft;
    const rule = openRule.value && { name: openRule.value.name, text: rules.textOf(openRule.value.id) };
    const body = {
      current: ProjectDrafts.namesOf(domains),
      folders,
      name,
      step: flow.step,
      summary,
      tag: token,
      talk,
      told,
      ...(icon ? { icon } : {}),
      ...(proposalId ? { proposal: proposalId } : {}),
      ...(rule ? { rule } : {}),
    };
    const stream = await $fetch<ReadableStream<Uint8Array>, string>("/api/projects/ask", {
      body,
      method: "POST",
      responseType: "stream",
      signal,
    });
    const ask = Symbol(told);
    const onLine = async (line: ChiefLine): Promise<void> => {
      if (line.kind === "failed") return failWith(line.failure);
      if (line.kind !== "done" && !signal.aborted) await act(line, { ask, signal });
    };
    await jsonLines(stream, { onLine, shape: Chief.Line, signal });
  };

  const remember = (): void => {
    if (exchange.value) talk = [...talk, exchange.value].slice(-TALK_MOST);
  };

  /** Folds away what was said, and stops Chief of Staff where it still is on it. */
  const hush = (): void => {
    if (isBusy.value) remember();
    stopper?.abort();
    exchange.value = undefined;
    refusal.value = undefined;
    isBusy.value = false;
    if (!chart.naming) chart.drop();
  };

  /** Brings back what the last change took, and with it folds away what was said about it. */
  const undo = (): void => {
    if (!isBusy.value) hush();
    np.undo();
  };

  const have = async (told: string, answer: (signal: AbortSignal) => Promise<void>): Promise<void> => {
    stopper = new AbortController();
    const { signal } = stopper;
    exchange.value = { told };
    isBusy.value = true;
    await answer(signal).catch((failure: unknown) => {
      if (signal.aborted) return;
      exchange.value = undefined;
      refusal.value = capital(failReason(failure) ?? "Chief of Staff did not get it. Send it again.");
      text.value ||= told;
    });
    if (signal.aborted) return;
    remember();
    isBusy.value = false;
  };

  const send = async (told: string): Promise<void> => {
    hush();
    if (await isPlain(told)) return;
    await have(told, (signal) => askChief(told, signal));
  };

  /** Draws the icon the user looked for and did not find, which needs no words once it is there. */
  const draw = async (id: string, told: string): Promise<void> => {
    hush();
    await have(`Draw ${told}`, (signal) => drawFor({ id, signal, told }));
    if (!isBusy.value) exchange.value = undefined;
  };

  // What was said belongs to the step it was said on, and Reading goes on to Domains by itself.
  const onStep = (_: FlowStep | undefined, was: FlowStep | undefined): void => {
    if (was !== "reading") hush();
  };
  watch(() => flow.step, onStep);

  // A rule the user opens or closes leaves behind what was said, and one that Chief of Staff opens keeps the ask it is about.
  const onRule = (): void => {
    if (!isBusy.value) hush();
  };
  watch(() => rules.open?.id, onRule);

  return { draw, error, exchange, hush, isBusy, placeholder, send, text, undo };
});
