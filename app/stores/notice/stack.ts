import { useDocumentVisibility, useWindowSize } from "@vueuse/core";
import z from "zod";
import type { LoginMethod } from "~~/shared/types/account";
import { AskState, type AskReply } from "~~/shared/types/asks";
import type { ChannelRaised, SidecarEvent } from "~~/shared/types/events";
import type { Project } from "~~/shared/types/workstream/state";
import { Notices } from "~~/shared/utils/notice";
import { ProjectFolders } from "~~/shared/utils/project/folders";
import type {
  BlockedCard,
  DismissCard,
  EscalationCard,
  Home,
  LoginCard,
  MentionCard,
  PermissionCard,
  QuestionCard,
  StackCard,
  StoppedCard,
  StoppedLine,
} from "~/utils/notice/cards";
import type { Shape, Sight, Wake } from "~/utils/notice/geometry";
import type { TaskMeta } from "~/utils/workstream/look";
import { TicketBoard } from "~/utils/ticket/board";

const Replied = z.object({ reach: z.object({ notified: z.array(z.string()) }) });
const Delivered = z.object({ delivered: z.boolean() });
const Closed = z.object({
  state: z.enum(AskState),
  outcome: z.object({ how: z.string(), text: z.string().optional() }).optional(),
});

const endOf = (card: DismissCard, { state, outcome }: z.infer<typeof Closed>): string | undefined => {
  if (state === "open" || !outcome) return undefined;
  if (outcome.how === "no") return `Dropped, and ${card.name} hears no.`;
  if (state === "void") return outcome.text;
  return `Done. ${outcome.text ?? ""}`.trim();
};

const without = <T>(record: Record<string, T>, id: string): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([one]) => one !== id));

// A hidden raise lives on in its channel thread, where an answer still reaches its author, so only the other kinds keep a short row.
const keepsRow = (card: StackCard): boolean => card.kind !== "mention";

const COUNT_MS = 5000;
const KEPT_MS = 3000;
const MARGIN = 16;
const STOPPED = "stopped";

export const $noticeStack = defineStore(() => {
  const sc = useSidecar();
  const task = $task();
  const channel = $channel();
  const notices = $notices();
  const changes = $changes();
  const questions = $questions();
  const logins = $logins();
  const preview = $previewOverlay();
  const nav = $nav();
  const chrome = useChrome();
  const front = $frontProject();
  const visibility = useDocumentVisibility();
  const win = useWindowSize();

  const kept = ref<Record<string, StackCard>>({});
  const read = ref<Record<string, true>>({});
  const expanded = ref<Record<string, true>>({});
  const rooms = ref<Record<string, number>>({});
  const wasSticky = ref(false);
  const deciding = ref<Record<string, true>>({});
  const dismissing = ref<Record<string, { pick: "no" } | { pick: "touch"; from: number }>>({});
  const refusals = ref<Record<string, string>>({});
  const arrived = ref(false);
  const run = ref(0);
  const sticky = ref(false);
  const hovered = ref(false);
  const zone = ref<Wake>();
  const replying = ref<string>();
  const draft = ref("");
  const isSending = ref(false);
  const isTyping = ref(false);
  const attached = useAttached();
  watch(attached.failure, (now) => {
    if (now && replying.value) failOn(replying.value, now);
  });
  const blocked = $blocked();
  const stopped = $stopped();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  let counter: ReturnType<typeof setTimeout> | undefined;

  const keyOf = ({ slug, session }: Home): string | undefined => {
    if (slug) return Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === slug)?.task.project;
    return session && (session.seat?.project ?? ProjectFolders.holding(task.projects, session.cwd)?.key);
  };

  const projectOf = (home: Home): Project | undefined => task.projects.find((one) => one.key === keyOf(home));

  const built = computed(() =>
    NoticeCards.cardsOf({
      asks: notices.asks,
      asked: Object.values(questions.open),
      askedAt: questions.askedAt,
      blocked: blocked.rows,
      stopped: { rows: stopped.rows, batch: stopped.batch },
      sessions: sc.sessions.value,
      projectOf,
      nameOf: (slug: string) => Tasks.saidOf(sc.catalogue.value, slug),
    }),
  );

  const stoppedCard = computed(() => built.value.find((one): one is StoppedCard => one.kind === "stopped"));

  const isViewed = (card: StackCard): boolean => {
    if (
      card.kind === "mention" ||
      card.kind === "login" ||
      card.kind === "blocked" ||
      card.kind === "stopped" ||
      card.kind === "dismiss"
    )
      return false;
    if (card.kind === "escalation") return task.slug === card.slug && channel.tab === "document";
    return !task.slug && sc.sessionKey.value === card.key;
  };

  const cards = computed<StackCard[]>(() => {
    const shown = built.value.filter((one) => !notices.hidden.has(one.id) && !isViewed(one));
    const answered = Object.values(kept.value).filter((one) => !shown.some((other) => other.id === one.id));
    return NoticeGeometry.ordered([...shown.map((one) => kept.value[one.id] ?? one), ...answered]);
  });

  const signOffs = computed((): TaskMeta[] =>
    changes.listed
      .filter(TicketBoard.isTicket)
      .filter(({ task: one }) => one.state === "finished" || (one.state === "review" && one.review === "you")),
  );

  const hiddenCards = computed<StackCard[]>(() =>
    built.value.filter((one) => keepsRow(one) && notices.hidden.has(one.id) && !isViewed(one)),
  );

  // A card that no one project owns, such as a login, needs you in every project.
  const isIn = (key: string | undefined, project?: string): boolean => !project || project === key;
  const isHere = (project?: string): boolean => isIn(front.project?.key, project);

  const needsIn = (key: string): number =>
    [...cards.value, ...hiddenCards.value].filter((one) => isIn(key, one.project)).length +
    signOffs.value.filter((one) => isIn(key, one.task.project)).length;

  const here = computed(() => {
    const shown = cards.value.filter((one) => isHere(one.project));
    const hidden = hiddenCards.value.filter((one) => isHere(one.project));
    const signing = signOffs.value.filter((one) => isHere(one.task.project));
    return {
      cards: shown,
      hiddenCards: hidden,
      signOffs: signing,
      needs: shown.length + hidden.length + signing.length,
    };
  });

  const confirmations = computed(() =>
    cards.value.filter((one) => NoticeGeometry.isConfirmation(one.kind)).map((one) => one.id),
  );
  const isScrimmed = computed(() => !!preview.glance);
  const hasOpen = computed(() => Object.keys(expanded.value).length > 0);
  const isApart = computed(() => hovered.value || sticky.value || hasOpen.value || zone.value === "whole");
  const shown = computed(() => cards.value.slice(0, NoticeGeometry.SHOWN));
  const left = computed(() => Math.max(cards.value.length - NoticeGeometry.SHOWN, 0));

  const sight = computed<Sight>(() => {
    if (isScrimmed.value || !cards.value.length) return "away";
    if (sticky.value || arrived.value || replying.value || hasOpen.value || isTyping.value || zone.value === "whole")
      return "out";
    return zone.value === "edge" ? "edge" : "away";
  });

  const isCounting = computed(
    () =>
      arrived.value &&
      sight.value === "out" &&
      !isApart.value &&
      !replying.value &&
      !isTyping.value &&
      visibility.value === "visible",
  );

  const hasBar = computed(() => arrived.value && !!cards.value[0] && !sticky.value);

  const optionsOf = (card: StackCard): number => {
    if (card.kind === "question") return card.question.options.length;
    if (card.kind === "escalation") return card.options.length;
    if (card.kind === "stopped") return card.lines.length;
    if (card.kind === "dismiss") return card.rows.length;
    return 0;
  };

  const dismissLine = (card: DismissCard): string | undefined => {
    const pressed = dismissing.value[card.id];
    const { removed, rows, line } = card.detail;
    if (!pressed) return refusals.value[card.id] ?? line;
    if (pressed.pick === "no") return undefined;
    const total = rows.filter((one) => !one.gone || one.isDone).flatMap((one) => one.goes).length;
    return removed.length > pressed.from ? `Removing ${removed.length} of ${total}` : "Waiting for your fingerprint.";
  };

  const lineOf = (card: StackCard): string | undefined =>
    card.kind === "dismiss" ? dismissLine(card) : NoticeCards.lineOf(card);

  const shapeOf = (card: StackCard): Shape => {
    const isGated = card.kind === "permission" || card.kind === "blocked";
    const shape: Shape = {
      kind: card.kind,
      options: optionsOf(card),
      isFull:
        card.kind === "stopped" || card.kind === "dismiss"
          ? !!expanded.value[card.id]
          : isGated && !!read.value[card.ref],
      lineChars: isGated || card.kind === "dismiss" ? lineOf(card)?.length : undefined,
      isReplying: replying.value === card.id,
      grow: 0,
    };
    const room = expanded.value[card.id] ? (rooms.value[card.id] ?? 0) : 0;
    return {
      ...shape,
      grow: NoticeGeometry.growOf({ shape, room, limit: win.height.value - NoticeGeometry.TOP - MARGIN }),
    };
  };

  const layout = computed(() => NoticeGeometry.layout(shown.value.map(shapeOf), isApart.value));

  const isInView = (slug: string): boolean =>
    task.slug === slug && channel.tab === "messages" && visibility.value === "visible" && document.hasFocus();

  const count = (): void => {
    clearTimeout(counter);
    run.value += 1;
    counter = setTimeout(() => (arrived.value = false), COUNT_MS);
  };

  const arrive = (): void => {
    const wasCounting = isCounting.value;
    arrived.value = true;
    if (wasCounting) count();
  };

  const hear = async ({ data: raise }: SidecarEvent<"channel.raised">): Promise<void> => {
    await notices.load();
    if (!isInView(raise.slug) && cards.value.some((one) => one.id === Notices.raiseId(raise.post))) arrive();
  };

  const hide = (id: string): void => {
    void notices.hide(id, true);
  };

  const unhide = (id: string): void => {
    void notices.hide(id, false);
  };

  const closeReply = (): void => {
    replying.value = undefined;
    draft.value = "";
    attached.clear();
  };

  const openStopped = (lines: StoppedLine[]): void => {
    const [only] = lines;
    if (lines.length === 1 && only) nav.go({ kind: "conversation", key: only.key });
  };

  const openLine = (key: string): void => nav.go({ kind: "conversation", key });

  const continueAll = (card: StoppedCard): Promise<void> => stopped.press(card.pressable);

  const open = (card: StackCard): void => {
    hide(card.id);
    if (card.kind === "mention") channel.land({ slug: card.raise.slug, thread: card.raise.post });
    else if (card.kind === "escalation") channel.land({ slug: card.slug, tab: "document" });
    else if (card.kind === "stopped") openStopped(card.lines);
    else if (card.kind === "dismiss") openLine(card.speaker?.key ?? "");
    else if (card.kind !== "login") nav.go({ kind: "conversation", key: card.key });
  };

  const reach = async (raise: ChannelRaised): Promise<void> => {
    const id = Notices.raiseId(raise.post);
    const before = cards.value.find((one) => one.id === id);
    if (before && sight.value === "out") return open(before);
    unhide(id);
    if (!cards.value.some((one) => one.id === id)) await notices.load();
    if (cards.value.some((one) => one.id === id)) arrive();
    else channel.land({ slug: raise.slug, thread: raise.post });
  };

  const reveal = (id: string): boolean => {
    unhide(id);
    const has = cards.value.some((one) => one.id === id);
    if (has) arrive();
    return has;
  };

  const reply = (card: MentionCard): void => {
    replying.value = card.id;
    draft.value = "";
  };

  const paste = (event: ClipboardEvent): void => {
    const files = Attachments.taken(event);
    if (files.length) attached.attach(files);
  };

  const send = async (): Promise<void> => {
    const card = cards.value.find((one) => one.id === replying.value);
    const typed = draft.value.trim();
    if (
      card?.kind !== "mention" ||
      isSending.value ||
      attached.isPending.value ||
      (!typed && !attached.files.value.length)
    )
      return;
    failOn(card.id);
    const text = AttachedFiles.append(
      typed,
      attached.files.value.map((one) => one.path),
    );
    const { slug, post, from } = card.raise;
    isSending.value = true;
    const sent = await notices.answerFor({ id: card.id, reply: { text }, schema: Replied }).catch((error: unknown) => {
      failOn(card.id, failLine(error, `Could not reply to ${card.name}`));
      return undefined;
    });
    isSending.value = false;
    if (!sent) return;
    closeReply();
    void notices.load();
    chrome.notify({
      text: sent.reach.notified.includes(from)
        ? `Replied in ${card.name}'s thread. ${card.name} picked it up`
        : `Replied in ${card.name}'s thread`,
      action: "Open",
      tip: "Open the thread",
      open: () => channel.land({ slug, thread: post }),
    });
  };

  const failures = ref<Partial<Record<string, string>>>({});
  // A card's own failure stays at its foot, and the next press on that card clears it.
  const failOn = (id: string, failure?: string): void => {
    failures.value = { ...failures.value, [id]: failure };
  };

  const drop = (id: string): void => {
    clearTimeout(timers.get(id));
    timers.delete(id);
    kept.value = without(kept.value, id);
  };

  const keep = (card: StackCard): void => {
    kept.value = { ...kept.value, [card.id]: card };
    timers.set(
      card.id,
      setTimeout(() => drop(card.id), KEPT_MS),
    );
  };

  const react = async (card: MentionCard, emoji: string): Promise<void> => {
    failOn(card.id);
    try {
      await notices.answer(card.id, { pick: emoji });
    } catch (error) {
      failOn(card.id, failLine(error, "Could not react"));
      return;
    }
    keep({ ...card, emoji });
    void notices.load();
  };

  const unreact = async (card: MentionCard): Promise<void> => {
    const { slug, post } = card.raise;
    drop(card.id);
    await $fetch(`/api/tasks/${encodeURIComponent(slug)}/react`, {
      method: "POST",
      body: { post, emoji: card.emoji, remove: true },
    }).catch((error: unknown) =>
      chrome.toast(
        withNextStep(failLine(error, "Could not take the reaction back"), "Take it back from the post in its channel."),
        "destructive",
      ),
    );
    void notices.load();
  };

  const answer = (card: QuestionCard | PermissionCard, pick: string): Promise<void> =>
    questions.pick({ ref: card.ref, question: card.question.question, answer: pick });

  const decide = async (card: EscalationCard, reply: AskReply): Promise<void> => {
    failOn(card.id);
    if (deciding.value[card.id]) return;
    deciding.value = { ...deciding.value, [card.id]: true };
    await notices
      .answer(card.id, reply)
      .catch((error: unknown) => failOn(card.id, failLine(error, "Could not send the decision")));
    deciding.value = without(deciding.value, card.id);
    void notices.load();
  };

  const approve = async (card: BlockedCard): Promise<void> => {
    failOn(card.id);
    const reply = { pick: "Approve" };
    const sent = await notices.answerFor({ id: card.id, reply, schema: Delivered }).catch((error: unknown) => {
      failOn(card.id, failLine(error, "It did not reach the conversation"));
      return undefined;
    });
    if (sent && !sent.delivered) failOn(card.id, "It did not reach the conversation. Try again in a moment.");
    await blocked.load();
  };

  const signIn = (card: LoginCard, method: LoginMethod): Promise<void> => logins.signIn(method, card.ask);

  const dismiss = async (card: DismissCard, pick: string): Promise<void> => {
    if (dismissing.value[card.id]) return;
    const pressed =
      pick === "No" ? { pick: "no" as const } : { pick: "touch" as const, from: card.detail.removed.length };
    dismissing.value = { ...dismissing.value, [card.id]: pressed };
    refusals.value = without(refusals.value, card.id);
    const closed = await notices.answerFor({ id: card.id, reply: { pick }, schema: Closed }).catch((error: unknown) => {
      refusals.value = { ...refusals.value, [card.id]: failReason(error) ?? "It did not go through, so try again" };
      return undefined;
    });
    dismissing.value = without(dismissing.value, card.id);
    const line = closed ? endOf(card, closed) : undefined;
    if (line) keep({ ...card, options: [], detail: { ...card.detail, line, isFailed: undefined } });
    void notices.load();
  };

  const readAll = (card: PermissionCard | BlockedCard): void => {
    read.value = { ...read.value, [card.ref]: true };
  };

  const fold = (): void => {
    expanded.value = {};
  };

  const toggle = (id: string): void => {
    const { [id]: was, ...rest } = expanded.value;
    expanded.value = was ? rest : { ...rest, [id]: true };
  };

  const measure = (id: string, room: number): void => {
    if (rooms.value[id] !== room) rooms.value = { ...rooms.value, [id]: room };
  };

  const swiped = (): void => {
    sticky.value = wasSticky.value;
  };

  const press = ({ isInside, isControl }: { isInside: boolean; isControl: boolean }): void => {
    wasSticky.value = sticky.value;
    if (isInside) {
      if (!isControl) sticky.value = true;
      return;
    }
    closeReply();
    fold();
    sticky.value = false;
  };

  watch(
    isCounting,
    (on) => {
      clearTimeout(counter);
      if (on) count();
    },
    { immediate: true },
  );

  watch(confirmations, (now, was) => {
    if (now.some((id) => !was.includes(id))) arrive();
  });

  watch(
    () => stopped.rows.map((one) => one.key),
    (now, was) => {
      if (!now.some((key) => !was.includes(key))) return;
      unhide(STOPPED);
      arrive();
    },
  );

  watch(
    () =>
      sc.sessions.value
        .filter((one) => one.lane?.name === "blocked" && one.presence === "online")
        .map((one) => one.key)
        .join(),
    () => void stopped.load(),
  );

  watch(cards, (now) => {
    if (replying.value && !now.some((one) => one.id === replying.value)) closeReply();
    const gone = Object.keys(expanded.value).filter((id) => !now.some((one) => one.id === id));
    if (gone.length)
      expanded.value = Object.fromEntries(Object.entries(expanded.value).filter(([id]) => !gone.includes(id)));
    if (now.length) return;
    arrived.value = false;
    sticky.value = false;
    hovered.value = false;
    zone.value = undefined;
  });

  return {
    failures,
    answer,
    approve,
    arrived,
    cards,
    closeReply,
    continueAll,
    decide,
    deciding,
    dismiss,
    dismissing,
    lineOf,
    draft,
    expanded,
    files: attached.files,
    hasBar,
    hear,
    hiddenCards,
    hide,
    hovered,
    isApart,
    isCounting,
    isPending: attached.isPending,
    isScrimmed,
    isSending,
    isTyping,
    layout,
    left,
    measure,
    needsIn,
    here,
    open,
    openLine,
    paste,
    press,
    react,
    read,
    readAll,
    reach,
    refusals,
    removeFile: attached.remove,
    reply,
    replying,
    reveal,
    run,
    send,
    shown,
    sight,
    signIn,
    signOffs,
    sticky,
    stoppedCard,
    swiped,
    toggle,
    unreact,
    zone,
  };
});
