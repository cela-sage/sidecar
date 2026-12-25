import { delay } from "es-toolkit";
import { until } from "@vueuse/core";
import type { ChartChange, ChiefAct } from "~~/shared/utils/project";
import type { ChiefAnswer } from "~/stores/project/talk/chief";
import type { IconDraft } from "~/stores/project/icons";
import type { Reply } from "~/stores/project/talk/replies";
import { $chart } from "../chart.ts";
import { $editor } from "../editor.ts";
import { $flow } from "../flow.ts";
import { $folders } from "../folders.ts";
import { $icons } from "../icons.ts";
import { $outfits } from "../outfits.ts";
import { $rules } from "../rules.ts";
import { $voices } from "../voices.ts";

type Of<K extends ChiefAct["kind"]> = Extract<ChiefAct, { kind: K }>;

export interface ChiefWork {
  ask: symbol;
  signal: AbortSignal;
}

export interface IconWork extends IconDraft {
  /** What is said while it is being drawn. */
  says?: string;
}

interface FaceWork extends Partial<Pick<ChiefWork, "ask">>, Pick<ChiefWork, "signal"> {
  /** The domain whose lead it is. */
  id: string;
  says?: string;
  told?: string;
}

// A change is drawn before the next one lands, so an ask that makes several is seen as each of them.
const APART_MS = 420;
const ANOTHER = "something else than it is now, which also says at a glance what the lead runs";

/** What Chief of Staff does with an ask, one act at a time, with `doing` for what it says while it is busy. */
export const $acts = defineStore(() => {
  const editor = $editor();
  const flow = $flow();
  const chart = $chart();
  const folders = $folders();
  const icons = $icons();
  const rules = $rules();
  const voices = $voices();
  const outfits = $outfits();
  const { run: findImage } = useAction(api.project.logo);
  const doing = ref<string>();

  // What is asked while the ink still runs is answered after it, so nothing on the stage is cut short.
  const filmed = async (): Promise<void> => {
    await nextTick();
    if (flow.filming) await until(() => flow.filming).toBeUndefined();
  };

  const face = ({ name, tag }: Of<"project">): void => {
    if (name) editor.setName(name);
    if (tag) editor.setToken(tag);
  };

  const KEEP: Reply = { pace: "now", say: "Keep it" };

  /** Draws an icon, which they can keep or have drawn again. */
  const draw = async ({ says, ...draft }: IconWork): Promise<Partial<ChiefAnswer>> => {
    const { id, told } = draft;
    doing.value = says;
    await icons.drawDraft(draft);
    const again: Reply["again"] = (signal) => draw({ id, isAgain: true, says: "ok, another way", signal, told });
    return { replies: [KEEP, { again, pace: "typed", say: "Try again" }] };
  };

  /** Puts another face on a lead, which is drawn first unless one that is there already will do. */
  const dress = async ({ ask, id, says, signal, told }: FaceWork): Promise<Partial<ChiefAnswer>> => {
    await filmed();
    if (told || !outfits.another(id, ask)) {
      doing.value = says ?? "drawing another one";
      await outfits.change({ id, signal, told: told ?? ANOTHER, ...filled({ ask }) });
    }
    const again: Reply["again"] = (next) => dress({ id, signal: next });
    return { replies: [KEEP, { again, pace: "typed", say: "Another one" }] };
  };

  const chooseImage: Reply = { pace: "now", run: () => void editor.pickImage(), say: "Choose an image" };

  /** Puts up the favicon or logo that the folders hold under such a name, and says whether they do. */
  const findLogo = async (signal: AbortSignal): Promise<boolean> => {
    const image = await findImage(editor.draft.folders, signal);
    if (image) editor.setFace({ image });
    return !!image;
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
    const words = editor.editFor(ask, () => chart.run(one));
    if (words && flow.step === "chart" && !Motion.isReduced()) await delay(APART_MS);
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

  const paint = ({ color, name }: Of<"color">): void => {
    const id = rules.named(name);
    if (id) chart.paint(id, color);
  };

  const settle = async (
    line: Exclude<ChiefAct, Of<"draw" | "image" | "say" | "wear">>,
    work: ChiefWork,
  ): Promise<void> => {
    if (line.kind === "folder") return void (await folders.find(line.name));
    if (line.kind === "project") return face(line);
    if (line.kind === "picture") return editor.editFor(work.ask, () => editor.setFace({ image: line.path }));
    if (line.kind === "color") return editor.editFor(work.ask, () => paint(line));
    if (line.kind === "rule") return changeRule(line);
    if (line.kind === "pick") return voices.give(line.voice, line.name && rules.named(line.name));
    if (line.kind === "voice") return voices.change(line.told, line.name && rules.named(line.name));
    if (line.kind === "icon") {
      const { icon, name } = line;
      return NameIcon.isIcon(icon) ? editor.editFor(work.ask, () => icons.setDraft(iconOf(name), icon)) : undefined;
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
    if (line.kind === "wear") {
      const id = rules.named(line.name);
      return id ? dress({ ...line, ...work, id }) : undefined;
    }
    if (line.kind === "image") return ShellPicks.canPick() ? { replies: [chooseImage] } : undefined;
    if (line.kind !== "say") await settle(line, work);
    return undefined;
  };

  return { doing, draw, filmed, findLogo, make, run };
});
