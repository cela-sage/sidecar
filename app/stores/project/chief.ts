import { Chief, type ChiefLine } from "~~/shared/utils/project";
import type { Reply } from "~/stores/project/replies";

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

/** Chief of Staff on a project that is being set up, who does what it is asked and says so. */
export const $projectChief = defineStore(() => {
  const np = $newProject();
  const flow = $projectFlow();
  const acts = $projectAct();

  // An act can answer by itself, but two that do would each ask something, and one text asks one thing.
  const ask = async ({ signal, talk, told }: ChiefAsked): Promise<ChiefAnswer | undefined> => {
    const { domains, folders, icon, image, name, proposalId, summary, token } = np.draft;
    const body = {
      current: ProjectDrafts.namesOf(domains),
      folders,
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
      ...(image ? { image } : {}),
      ...(proposalId ? { proposal: proposalId } : {}),
    };
    const stream = await $fetch<ReadableStream<Uint8Array>, string>("/api/projects/ask", {
      body,
      method: "POST",
      responseType: "stream",
      signal,
    });
    const work = { ask: Symbol(told), signal };
    const own: Partial<ChiefAnswer>[] = [];
    let answer: ChiefAnswer | undefined;
    const onLine = async (line: ChiefLine): Promise<void> => {
      if (line.kind === "failed") return failWith(line.failure);
      if (line.kind === "say") answer = spoken(line);
      else if (line.kind !== "done" && !signal.aborted) own.push((await acts.run(line, work)) ?? {});
    };
    await jsonLines(stream, { onLine, shape: Chief.Line, signal });
    await acts.filmed();
    const spoke = own.filter(({ replies, text }) => replies ?? text);
    return spoke.length === 1 ? { text: DONE, ...answer, ...spoke[0] } : answer;
  };

  return { ask };
});
