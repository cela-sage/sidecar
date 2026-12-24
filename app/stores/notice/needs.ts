import z from "zod";
import type { LoginMethod } from "~~/shared/types/account";
import { AskState, type AskReply } from "~~/shared/types/asks";
import { ProjectFolders } from "~~/shared/utils/project/folders";
import { isApproving } from "~~/shared/types/permission";
import type {
  BlockedCard,
  DismissCard,
  Home,
  MentionCard,
  SignOffCard,
  StackCard,
  StoppedCard,
} from "~/utils/notice/cards";
import { TicketBoard } from "~/utils/ticket/board";

export interface Needs {
  /** What waits on an answer, in the order it is asked. */
  cards: StackCard[];
  /** Reports that work is done, which only say so. */
  finished: MentionCard[];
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

const isFinished = (card: StackCard): card is MentionCard => card.kind === "mention" && !!card.raise.finished;

/** Everything that waits on the user, which Chief of Staff asks in its chat. */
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
  const ticket = $ticket();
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
      blocked: blocked.rows.filter((one) => !isApproving(one.state)),
      stopped: { rows: stopped.rows, batch: stopped.batch },
      sessions: sc.sessions.value,
      projectOf: (home) => task.projects.find((one) => one.key === projectOf(home)),
      nameOf: (slug) => Tasks.saidOf(sc.catalogue.value, slug),
    }),
  );

  const signOffs = computed(() =>
    changes.listed
      .filter(TicketBoard.isTicket)
      .filter(({ task: one }) => one.state === "finished" || (one.state === "review" && one.review === "you"))
      .map((meta) => SignOffs.cardOf({ meta, name: ROLE_NAME.EA, sessions: sc.sessions.value })),
  );

  const all = computed((): StackCard[] => [...cards.value, ...signOffs.value]);

  // What no one project owns, such as a login, needs you in every project.
  const needsIn = (key?: string): Needs => {
    const shown = all.value.filter((one) => !one.project || one.project === key);
    return {
      cards: shown.filter((one) => !isFinished(one)).sort(AskCards.inOrder),
      finished: shown.filter(isFinished),
    };
  };
  const here = computed(() => needsIn(front.project?.key));

  const openLine = (key: string): void => nav.go({ kind: "conversation", key });

  /** Opens the place where a need is answered. */
  const open = (card: StackCard): void => {
    if (card.kind === "mention") channel.land({ slug: card.raise.slug, thread: card.raise.post });
    else if (card.kind === "signOff") nav.go({ kind: "ticket", slug: card.slug });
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
    await notices.load();
  };

  const reply = (card: StackCard, said: AskReply): Promise<void> =>
    settle({
      fallback: "Your answer did not send",
      id: card.id,
      run: async () => {
        await notices.answer(card.id, said);
        return undefined;
      },
    });

  const signOff = ({ id, slug }: SignOffCard): Promise<void> =>
    settle({
      fallback: "The ticket was not signed off",
      id,
      run: () => ticket.judge({ slug, verdict: "pass" }),
    });

  const sendBack = ({ id, slug }: SignOffCard, note: string): Promise<void> =>
    settle({
      fallback: "The ticket did not go back",
      id,
      run: () => ticket.judge({ note, slug, verdict: "back" }),
    });

  /** A report that work is done is read once it was seen. */
  const seen = async (list: MentionCard[]): Promise<void> => {
    await Promise.all(list.map(({ id }) => notices.answer(id, { pick: "read" }).catch(() => undefined)));
    await notices.load();
  };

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
      fallback: "It did not go through",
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

  return {
    all,
    approve,
    continueAll,
    dismiss,
    failures,
    here,
    needsIn,
    open,
    openLine,
    reply,
    seen,
    sendBack,
    sending,
    signIn,
    signOff,
  };
});
