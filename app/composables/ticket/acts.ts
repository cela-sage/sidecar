import type { ComputedRef, Ref } from "vue";
import type { TaskMeta } from "~/utils/workstream/look";

export interface TicketAct {
  label: string;
  run: () => void;
}

export interface TicketActs {
  acts: ComputedRef<TicketAct[]>;
  failure: Ref<string | undefined>;
  /** The next words say what to change, and go back with the ticket. */
  isReturning: Ref<boolean>;
  sendBack: (note: string) => Promise<boolean>;
}

/** What a ticket can be answered with instead of words, from where it stands. */
export const useTicketActs = (metaOf: () => TaskMeta, pickTeam: () => void): TicketActs => {
  const ticket = $ticket();
  const talk = $ticketTalk();
  const failure = ref<string>();
  const isReturning = ref(false);

  const attempt = async (run: () => Promise<string | undefined>): Promise<boolean> => {
    failure.value = undefined;
    failure.value = await run();
    return !failure.value;
  };

  const act = (label: string, run: () => Promise<string | undefined>): TicketAct => ({
    label,
    run: () => void attempt(run),
  });

  const back: TicketAct = { label: "Send back", run: () => (isReturning.value = true) };

  const drafting = (meta: TaskMeta): TicketAct[] => {
    if (talk.isWriting) return [];
    const last = talk.chat.turns.at(-1);
    if (last?.failed) return [{ label: "Try again", run: () => void talk.again() }];
    const { proposal } = last ?? {};
    const isLoose = !!proposal && !last?.wrote;
    return [
      ...(isLoose ? [{ label: "Use this description", run: () => void talk.take(proposal) }] : []),
      ...(talk.isRead && !last ? [act("Write it up", () => ticket.set(meta.slug, { label: "refine" }))] : []),
      meta.task.team ? act("Start", () => ticket.start(meta)) : { label: "Pick a team", run: pickTeam },
    ];
  };

  const carryOn = (meta: TaskMeta): TicketAct =>
    act("Carry on", async () => {
      const text = await ticket.move({ slug: meta.slug, state: "running" });
      if (!text) await talk.say("Done, carry on");
      return text;
    });

  const signing = (meta: TaskMeta, label: string): TicketAct[] => [
    act(label, () => ticket.judge({ slug: meta.slug, verdict: "pass" })),
    back,
  ];

  const acts = computed((): TicketAct[] => {
    const meta = metaOf();
    const { review, state } = meta.task;
    if (isReturning.value) return [];
    if (state === "backlog") return drafting(meta);
    if (state === "blocked" || state === "waiting") return [carryOn(meta)];
    if (state === "review" && review === "you") return signing(meta, "Sign off");
    if (state === "review" && review === "pr") return signing(meta, "It's merged");
    if (state !== "finished") return [];
    return [act("Sign off", () => ticket.move({ slug: meta.slug, state: "archived" })), back];
  });

  const sendBack = async (note: string): Promise<boolean> => {
    const isSent = await attempt(() => ticket.judge({ slug: metaOf().slug, verdict: "back", note }));
    if (isSent) isReturning.value = false;
    return isSent;
  };

  watch(
    () => metaOf().slug,
    () => {
      failure.value = undefined;
      isReturning.value = false;
    },
  );

  return { acts, failure, isReturning, sendBack };
};
