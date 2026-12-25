import { refThrottled } from "@vueuse/core";
import { Chief, type ChiefLine } from "~~/shared/utils/project";
import type { Reply } from "~/stores/project/talk/replies";
import { $acts } from "./acts.ts";
import { $editor } from "../editor.ts";
import { $icons } from "../icons.ts";

export interface ChiefExchange {
  told: string;
  said?: string;
}

export interface ChiefAsked {
  signal: AbortSignal;
  /** The last of what the two of them said before it. */
  talk: ChiefExchange[];
  told: string;
}

/** What is said back. One that asks something holds what answers it, or nothing when any words do. */
export interface ChiefAnswer {
  text: string;
  /** The words did not reach anyone, so they are back in the prompt. */
  isLost?: boolean;
  replies?: Reply[];
}

// What Chief of Staff offers to press is said back in the user's own words, and a question can come with nothing to press.
const spoken = ({ replies: offers = [], text }: Extract<ChiefLine, { kind: "say" }>): ChiefAnswer => {
  const isAsking = offers.length > 0 || text.endsWith("?");
  return { text, ...(isAsking ? { replies: offers.map((say): Reply => ({ pace: "typed", say })) } : {}) };
};

const DONE = "there you go";
const DOING_MS = 900;

/** Chief of Staff on a project that is being set up, who does what it is asked and says so. What it is doing stays up long enough to be read. */
export const $chief = defineStore(() => {
  const editor = $editor();
  const acts = $acts();
  const icons = $icons();
  const { run: askServer } = useAction(api.project.ask);
  const doing = ref<string>();
  const paced = refThrottled(doing, DOING_MS);
  const saying = computed(() => icons.saying ?? (doing.value ? paced.value : undefined));

  /** Takes back what it said it was doing. */
  const quiet = (): void => {
    icons.saying = undefined;
    doing.value = undefined;
  };

  // An act can answer by itself, but two that do would each ask something, and one text asks one thing.
  const ask = async ({ signal, talk, told }: ChiefAsked): Promise<ChiefAnswer | undefined> => {
    const { domains, folders, icon, image, name, proposalId, summary, token } = editor.draft;
    const asked = {
      current: ProjectDrafts.namesOf(domains),
      folders,
      gone: editor.gone,
      leads: domains.map(({ lead, name: domain, texts }) => ({
        domain,
        name: lead,
        ...(texts ? { text: DraftVoices.lineOf(texts) } : {}),
      })),
      name,
      step: editor.draft.step,
      summary,
      tag: token,
      talk,
      told,
      ...filled({ icon, image, proposal: proposalId }),
    };
    const stream = await askServer({ asked, signal });
    const work = { ask: Symbol(told), signal };
    const own: Partial<ChiefAnswer>[] = [];
    let answer: ChiefAnswer | undefined;
    const onLine = async (line: ChiefLine): Promise<void> => {
      if (line.kind === "failed") return failWith(line.failure);
      if (line.kind === "done" || signal.aborted) return;
      if (line.kind === "doing") doing.value = line.says;
      else if (line.kind === "say") answer = spoken(line);
      else own.push((await acts.run(line, work)) ?? {});
    };
    await jsonLines(stream, { onLine, shape: Chief.Line, signal });
    await acts.filmed();
    const spoke = own.filter(({ replies, text }) => replies ?? text);
    return spoke.length === 1 ? { text: DONE, ...answer, ...spoke[0] } : answer;
  };

  /** Puts up the logo that the folders hold under such a name, and looks further where they hold none. */
  const findLogo = async (asked: ChiefAsked): Promise<ChiefAnswer | undefined> =>
    (await acts.findLogo(asked.signal)) ? { text: "found it 👌" } : ask(asked);

  return { ask, findLogo, quiet, saying };
});
