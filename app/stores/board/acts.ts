import type { TaskMeta } from "~/utils/workstream/look";
import { $talk } from "./talk.ts";

export interface TicketAct {
  label: string;
  run: () => void;
}

export interface TicketAsk {
  acts: TicketAct[];
  /** What the presses answer, where nobody has just said it. */
  line: string;
}

/** What the open ticket can be answered with instead of words. While it is returning, the next words say what to change. */
export const $acts = defineStore(() => {
  const ticket = $ticket();
  const talk = $talk();
  const failure = ref<string>();
  const isReturning = ref(false);
  const isPickingTeam = ref(false);

  const attempt = async (run: () => Promise<string | undefined>): Promise<boolean> => {
    failure.value = undefined;
    failure.value = await run();
    return !failure.value;
  };

  const act = (label: string, run: () => Promise<string | undefined>): TicketAct => ({
    label,
    run: () => void attempt(run),
  });

  const back: TicketAct = { label: "Send it back", run: () => (isReturning.value = true) };
  const done = "It's done. Good to go?";

  const drafting = (meta: TaskMeta): TicketAsk | undefined => {
    if (talk.isWriting || talk.isSending || !talk.isRead) return undefined;
    const last = talk.chat.turns.at(-1);
    if (last?.failed) return { acts: [{ label: "Try again", run: () => void talk.again() }], line: "" };
    const begin = meta.task.team
      ? act("Start", () => ticket.start(meta))
      : { label: "Pick a team", run: () => (isPickingTeam.value = true) };
    const { proposal } = last ?? {};
    if (proposal && !last?.wrote)
      return {
        acts: [{ label: "Use mine", run: () => void talk.take(proposal) }, begin],
        line: "The page changed while I wrote. Use mine?",
      };
    if (last || talk.page) return { acts: [begin], line: meta.task.team ? "Should I start?" : "Which team takes it?" };
    return {
      acts: [act("Write it up", () => ticket.set(meta.slug, { label: "refine" })), begin],
      line: "Should I write it up first?",
    };
  };

  const carryOn = (meta: TaskMeta): TicketAct =>
    act("Carry on", async () => {
      const text = await ticket.move({ slug: meta.slug, state: "running" });
      if (!text) await talk.say("Done, carry on");
      return text;
    });

  const passing = (meta: TaskMeta, label: string): TicketAct =>
    act(label, () => ticket.judge({ slug: meta.slug, verdict: "pass" }));

  const ask = computed((): TicketAsk | undefined => {
    const { meta } = ticket;
    if (!meta || isReturning.value) return undefined;
    const { review, state } = meta.task;
    if (state === "backlog") return drafting(meta);
    if (state === "blocked" || state === "waiting") return { acts: [carryOn(meta)], line: "Can I carry on?" };
    if (state === "finished")
      return {
        acts: [act("Sign it off", () => ticket.move({ slug: meta.slug, state: "archived" })), back],
        line: done,
      };
    if (state !== "review") return undefined;
    if (review === "you") return { acts: [passing(meta, "Sign it off"), back], line: done };
    return review === "pr" ? { acts: [passing(meta, "It's merged"), back], line: "Is it merged?" } : undefined;
  });

  const sendBack = async (note: string): Promise<boolean> => {
    const { slug } = ticket;
    const isSent = !!slug && (await attempt(() => ticket.judge({ slug, verdict: "back", note })));
    if (isSent) isReturning.value = false;
    return isSent;
  };

  watch(
    () => ticket.slug,
    () => {
      failure.value = undefined;
      isReturning.value = false;
      isPickingTeam.value = false;
    },
  );

  return { ask, failure, isPickingTeam, isReturning, sendBack };
});
