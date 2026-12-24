import { until } from "@vueuse/core";
import type { ChartChange, ChiefAct } from "~~/shared/utils/project";
import type { IconDraft } from "~/stores/project/icon";

type Of<K extends ChiefAct["kind"]> = Extract<ChiefAct, { kind: K }>;

export interface ChiefWork {
  ask: symbol;
  signal: AbortSignal;
}

// A change is drawn before the next one lands, so an ask that makes several is seen as each of them.
const APART_MS = 420;

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** What Chief of Staff does with an ask, one act at a time. */
export const $projectAct = defineStore(() => {
  const np = $newProject();
  const flow = $projectFlow();
  const chart = $projectChart();
  const folders = $projectFolders();
  const icons = $projectIcon();
  const rules = $projectRule();
  const voices = $projectVoices();

  // What is asked while the ink still runs is answered after it, so nothing on the stage is cut short.
  const filmed = async (): Promise<void> => {
    await nextTick();
    if (flow.filming) await until(() => flow.filming).toBeUndefined();
  };

  const face = ({ name, tag }: Of<"project">): void => {
    if (name) np.setName(name);
    if (tag) np.setToken(tag);
  };

  const draw = async (draft: IconDraft): Promise<void> => icons.setDraft(draft.id, await icons.drawDraft(draft));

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

  // Several changes one after another come back with one undo.
  const change = async (one: ChartChange, ask: symbol): Promise<string | undefined> => {
    await filmed();
    const words = np.editFor(ask, () => chart.run(one));
    if (words && flow.step === "chart" && !Motion.isReduced()) await wait(APART_MS);
    return words;
  };

  /** Makes changes that are ready to be made, and answers with what there is to say about the first. */
  const make = async (changes: ChartChange[], signal: AbortSignal): Promise<string | undefined> => {
    const ask = Symbol("suggested");
    const said: string[] = [];
    for (const one of changes) if (!signal.aborted) said.push((await change(one, ask)) ?? "");
    await filmed();
    return said.find(Boolean);
  };

  const run = async (line: ChiefAct, { ask, signal }: ChiefWork): Promise<void> => {
    if (line.kind === "say") return;
    if (line.kind === "folder") return void (await folders.find(line.name));
    if (line.kind === "project") return face(line);
    if (line.kind === "rule") return changeRule(line);
    if (line.kind === "voice") return voices.change(line.told, line.name && rules.named(line.name));
    if (line.kind === "draw") return draw({ id: iconOf(line.name), signal, told: line.told });
    if (line.kind === "icon") {
      const { icon, name } = line;
      return NameIcon.isIcon(icon) ? np.editFor(ask, () => icons.setDraft(iconOf(name), icon)) : undefined;
    }
    if (line.kind === "leave") {
      const path = folders.named(line.name);
      return path ? void (await folders.leave(path)) : undefined;
    }
    await change(line, ask);
  };

  return { draw, filmed, make, run };
});
