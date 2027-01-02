import type { TaskMeta } from "~/utils/workstream/look";
import { $talk } from "./talk.ts";

export interface TicketAct {
  label: string;
  run: () => void;
}

export interface TicketAsk {
  acts: TicketAct[];
  line: string;
}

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

  const ask = computed((): TicketAsk | undefined => {
    const { meta } = ticket;
    if (!meta || isReturning.value) return undefined;
    const { state } = meta.task;
    if (state === "backlog") return drafting(meta);
    if (state === "blocked" || state === "waiting") return { acts: [carryOn(meta)], line: "Can I carry on?" };
    if (state !== "finished") return undefined;
    return {
      acts: [act("Sign it off", () => ticket.judge({ slug: meta.slug, verdict: "pass" })), back],
      line: "It's done. Good to go?",
    };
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
