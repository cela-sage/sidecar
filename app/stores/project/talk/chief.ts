import { refThrottled } from "@vueuse/core";
import { Chief, type ChiefLine } from "~~/shared/utils/project";
import type { Reply } from "~/stores/project/talk/replies";
import { $acts } from "./acts.ts";
import { $chart } from "../chart.ts";
import { $editor } from "../editor.ts";

export interface ChiefExchange {
  told: string;
  said?: string;
}

export interface ChiefAsked {
  on?: string;
  signal: AbortSignal;
  talk: ChiefExchange[];
  told: string;
}

export interface ChiefAnswer {
  text: string;
  isLost?: boolean;
  replies?: Reply[];
}

const spoken = ({ replies: offers = [], text }: Extract<ChiefLine, { kind: "say" }>): ChiefAnswer => {
  const isAsking = offers.length > 0 || text.endsWith("?");
  return { text, ...(isAsking ? { replies: offers.map((say): Reply => ({ pace: "typed", say })) } : {}) };
};

const DOING_MS = 900;

export const $chiefTalk = defineStore(() => {
  const editor = $editor();
  const acts = $acts();
  const chart = $chart();
  const { run: askServer } = useAction(api.project.ask);
  const paced = refThrottled(
    computed(() => acts.doing),
    DOING_MS,
  );
  const saying = computed(() => (acts.doing ? paced.value : undefined));

  const quiet = (): void => {
    acts.doing = undefined;
  };

  // An act can answer by itself, but two that do would each ask something, and one text asks one thing.
  const ask = async ({ on, signal, talk, told }: ChiefAsked): Promise<ChiefAnswer | undefined> => {
    const { domains, folders, icon, image, name, proposalId, summary, token, way } = editor.draft;
    const asked = {
      current: ProjectDrafts.namesOf(domains),
      folders,
      gone: editor.gone,
      leads: domains.map((one) => ({
        color: one.color,
        domain: one.name,
        name: one.lead,
        ...filled({
          text: one.texts && DraftVoices.lineOf(one.texts),
          wears: DraftLeads.wardrobeOf(one, domains).worn?.object,
        }),
      })),
      name,
      step: editor.draft.step,
      summary,
      tag: token,
      talk,
      told,
      ...filled({
        icon,
        image,
        open: on && chart.find(on)?.domain.lead,
        proposal: proposalId,
        ready: editor.turned?.split,
        split: way?.split,
      }),
    };
    const stream = await askServer({ asked, signal });
    const work = { ask: Symbol(told), signal };
    const own: Partial<ChiefAnswer>[] = [];
    let answer: ChiefAnswer | undefined;
    const onLine = async (line: ChiefLine): Promise<void> => {
      if (line.kind === "failed") return failWith(line.failure);
      if (line.kind === "done" || signal.aborted) return;
      if (line.kind === "doing") acts.doing = line.says;
      else if (line.kind === "say") answer = spoken(line);
      else own.push((await acts.run(line, work)) ?? {});
    };
    await jsonLines(stream, { onLine, shape: Chief.Line, signal });
    await acts.filmed();
    const spoke = own.filter(({ replies, text }) => replies ?? text);
    return spoke.length === 1 ? { text: ChiefSaid.at(editor.draft.step).done, ...answer, ...spoke[0] } : answer;
  };

  const findLogo = async (asked: ChiefAsked): Promise<ChiefAnswer | undefined> =>
    (await acts.findLogo(asked.signal)) ? { text: "found it 👌" } : ask(asked);

  return { ask, findLogo, quiet, saying };
});
