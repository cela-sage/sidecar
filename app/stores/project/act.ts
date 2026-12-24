import { until } from "@vueuse/core";
import type { ChartChange, ChiefAct } from "~~/shared/utils/project";
import type { ChiefAnswer } from "~/stores/project/chief";
import type { IconDraft } from "~/stores/project/icon";
import type { Reply } from "~/stores/project/replies";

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

  /** Draws an icon, which they can keep or have drawn again. */
  const draw = async (draft: IconDraft): Promise<Partial<ChiefAnswer>> => {
    const { id, told } = draft;
    await icons.drawDraft(draft);
    return {
      replies: [
        { pace: "now", say: "Keep it" },
        { draws: { id, isAgain: true, says: "ok, another way", told }, pace: "typed", say: "Try again" },
      ],
    };
  };

  const chooseImage: Reply = { pace: "now", run: () => void np.pickImage(), say: "Choose an image" };

  /** Puts up the favicon or logo that the folders hold, and asks for an image where they hold none. */
  const findLogo = async (signal: AbortSignal): Promise<Partial<ChiefAnswer> | undefined> => {
    const body = { folders: np.draft.folders };
    const { path } = await $fetch<{ path?: string }>("/api/projects/logo", { body, method: "POST", signal });
    if (path) return void np.setFace({ image: path });
    if (!ShellPicks.canPick()) return { text: "couldn't find one in your folders" };
    return { replies: [chooseImage], text: "couldn't find one in your folders. got an image?" };
  };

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

  const settle = async (
    line: Exclude<ChiefAct, Of<"draw" | "image" | "logo" | "say">>,
    work: ChiefWork,
  ): Promise<void> => {
    if (line.kind === "folder") return void (await folders.find(line.name));
    if (line.kind === "project") return face(line);
    if (line.kind === "rule") return changeRule(line);
    if (line.kind === "pick") return voices.give(line.voice, line.name && rules.named(line.name));
    if (line.kind === "voice") return voices.change(line.told, line.name && rules.named(line.name));
    if (line.kind === "icon") {
      const { icon, name } = line;
      return NameIcon.isIcon(icon) ? np.editFor(work.ask, () => icons.setDraft(iconOf(name), icon)) : undefined;
    }
    if (line.kind === "leave") {
      const path = folders.named(line.name);
      return path ? void (await folders.leave(path)) : undefined;
    }
    await change(line, work.ask);
  };

  /** Does one act, and answers where it has something of its own to say or to offer. */
  const run = async (line: ChiefAct, work: ChiefWork): Promise<Partial<ChiefAnswer> | undefined> => {
    const { signal } = work;
    if (line.kind === "draw") {
      const { name, says, told } = line;
      return draw({ id: iconOf(name), says, signal, told });
    }
    if (line.kind === "logo") return findLogo(signal);
    if (line.kind === "image") return ShellPicks.canPick() ? { replies: [chooseImage] } : undefined;
    if (line.kind !== "say") await settle(line, work);
    return undefined;
  };

  return { draw, filmed, findLogo, make, run };
});
