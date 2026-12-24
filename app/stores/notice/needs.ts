import z from "zod";
import type { LoginMethod } from "~~/shared/types/account";
import { AskState, type AskReply } from "~~/shared/types/asks";
import { ProjectFolders } from "~~/shared/utils/project/folders";
import type { BlockedCard, DismissCard, EscalationCard, Home, StackCard, StoppedCard } from "~/utils/notice/cards";
import type { TaskMeta } from "~/utils/workstream/look";
import { TicketBoard } from "~/utils/ticket/board";

export interface Needs {
  cards: StackCard[];
  signOffs: TaskMeta[];
  count: number;
  /** When the newest of them came. */
  at: number;
}

interface Settling {
  fallback: string;
  id: string;
  run: () => Promise<string | undefined>;
}

const Delivered = z.object({ delivered: z.boolean() });
const Closed = z.object({
  state: z.enum(AskState),
  outcome: z.object({ how: z.string(), text: z.string().optional() }).optional(),
});

/** Everything that waits on the user, which Chief of Staff lists in its chat. */
export const $needs = defineStore(() => {
  const sc = useSidecar();
  const task = $task();
  const blocked = $blocked();
  const changes = $changes();
  const channel = $channel();
  const front = $frontProject();
  const logins = $logins();
  const nav = $nav();
  const notices = $notices();
  const questions = $questions();
  const stopped = $stopped();
  const sending = ref<Partial<Record<string, boolean>>>({});
  const failures = ref<Partial<Record<string, string>>>({});

  const projectOf = ({ slug, session }: Home): string | undefined => {
    if (slug) return Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === slug)?.task.project;
    return session && (session.seat?.project ?? ProjectFolders.holding(task.projects, session.cwd)?.key);
  };

  const cards = computed(() =>
    NoticeCards.cardsOf({
      asks: notices.asks,
      asked: Object.values(questions.open),
      askedAt: questions.askedAt,
      blocked: blocked.rows,
      stopped: { rows: stopped.rows, batch: stopped.batch },
      sessions: sc.sessions.value,
      projectOf: (home) => task.projects.find((one) => one.key === projectOf(home)),
      nameOf: (slug) => Tasks.saidOf(sc.catalogue.value, slug),
    }).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)),
  );

  const signOffs = computed((): TaskMeta[] =>
    changes.listed
      .filter(TicketBoard.isTicket)
      .filter(({ task: one }) => one.state === "finished" || (one.state === "review" && one.review === "you")),
  );

  // What no one project owns, such as a login, needs you in every project. A sign-off keeps no time, so it reads as the newest.
  const needsIn = (key?: string): Needs => {
    const shown = cards.value.filter((one) => !one.project || one.project === key);
    const signing = signOffs.value.filter((one) => !one.task.project || one.task.project === key);
    const at = signing.length ? Infinity : Math.max(0, ...shown.map((one) => Date.parse(one.at)));
    return { at, cards: shown, count: shown.length + signing.length, signOffs: signing };
  };
  const here = computed(() => needsIn(front.project?.key));

  const openLine = (key: string): void => nav.go({ kind: "conversation", key });

  /** Opens the place where a need is answered. */
  const open = (card: StackCard): void => {
    if (card.kind === "mention") channel.land({ slug: card.raise.slug, thread: card.raise.post });
    else if ("key" in card) openLine(card.key);
  };

  // A row's own failure stays on it, and the next press on that row clears it.
  const settle = async ({ fallback, id, run }: Settling): Promise<void> => {
    if (sending.value[id]) return;
    sending.value = { ...sending.value, [id]: true };
    failures.value = { ...failures.value, [id]: undefined };
    const failure = await run().catch((error: unknown) => failLine(error, fallback));
    failures.value = { ...failures.value, [id]: failure };
    sending.value = { ...sending.value, [id]: false };
    void notices.load();
  };

  const decide = (card: EscalationCard, reply: AskReply): Promise<void> =>
    settle({
      fallback: "Could not send the decision",
      id: card.id,
      run: async () => {
        await notices.answer(card.id, reply);
        return undefined;
      },
    });

  const approve = (card: BlockedCard): Promise<void> =>
    settle({
      fallback: "It did not reach the conversation",
      id: card.id,
      run: async () => {
        const sent = await notices.answerFor({ id: card.id, reply: { pick: "Approve" }, schema: Delivered });
        await blocked.load();
        return sent.delivered ? undefined : "It did not reach the conversation. Try again in a moment.";
      },
    });

  const dismiss = (card: DismissCard, pick: string): Promise<void> =>
    settle({
      fallback: "It did not go through, so try again",
      id: card.id,
      run: async () => {
        await notices.answerFor({ id: card.id, reply: { pick }, schema: Closed });
        return undefined;
      },
    });

  const continueAll = (card: StoppedCard): Promise<void> => stopped.press(card.pressable);

  const signIn = (method: LoginMethod, ask: string): Promise<void> => logins.signIn(method, ask);

  watch(
    () =>
      sc.sessions.value
        .filter((one) => one.lane?.name === "blocked" && one.presence === "online")
        .map((one) => one.key)
        .join(),
    () => void stopped.load(),
  );

  return { approve, continueAll, decide, dismiss, failures, here, needsIn, open, openLine, sending, signIn };
});
