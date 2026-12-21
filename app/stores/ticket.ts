import { TicketBoard } from "~/utils/ticket/board";
import { TicketHeld } from "~/utils/ticket/held";
import type { TaskChanged } from "~~/shared/types/desk";
import type { HistoryEntry, ReviewVerdict } from "~~/shared/types/workstream/history";
import type { ArtifactTask, Priority, TaskState, Tester, TicketLabel } from "~~/shared/types/workstream/state";
import type { TicketComment } from "~~/shared/types/ticket";
import { Workstreams } from "~~/shared/utils/workstream/name";
import type { BoardColumn, BoardFilter } from "~/utils/ticket/board";
import type { TaskMeta } from "~/utils/workstream/look";

export type TicketTab = "description" | "comments" | "subtasks" | "handoff" | "qa" | "activity";

export interface TicketSet {
  label?: TicketLabel;
  priority?: Priority;
  bug?: boolean;
  team?: string;
}

export interface TicketMove {
  slug: string;
  state: TaskState;
  testing?: Tester[];
  reason?: string;
}

/** A filing hands back the new ticket's slug, or the sentence of why it was not filed. */
export interface TicketFiled {
  slug?: string;
  failure?: string;
}

export interface TicketFiling {
  title: string;
  bug: boolean;
}

const withFields = ({ bug, ...task }: ArtifactTask, fields: TicketSet): ArtifactTask => {
  const { bug: isBug = !!bug, ...rest } = fields;
  return { ...task, ...rest, ...(isBug ? { bug: true } : {}) };
};

export interface TicketJudged {
  slug: string;
  verdict: ReviewVerdict;
  note?: string;
}

export const $ticket = defineStore(() => {
  const sc = useSidecar();
  const task = $task();
  const router = useRouter();
  const project = ref<string>();
  const slug = ref<string>();
  const tab = ref<TicketTab>("description");
  const filter = ref<BoardFilter>({});
  const entries = ref<HistoryEntry[]>([]);
  const comments = ref<TicketComment[]>([]);
  const beside = ref<string>();
  const events = useEvents();

  const changes = $changes();
  const tickets = computed((): TaskMeta[] =>
    project.value ? TicketBoard.ticketsOf(changes.listed, project.value) : [],
  );
  const columns = computed((): BoardColumn[] => TicketBoard.columnsOf(tickets.value, filter.value));
  const meta = computed((): TaskMeta | undefined => tickets.value.find((one) => one.slug === slug.value));
  const waiting = computed((): number => tickets.value.filter(TicketBoard.waitsOnYou).length);

  const openBoard = (key: string): void => {
    task.close();
    if (project.value !== key) filter.value = {};
    slug.value = undefined;
    project.value = key;
  };

  const ticketOf = (at: string): TaskMeta | undefined =>
    changes.listed.filter(TicketBoard.isTicket).find((one) => one.slug === at);

  const isTicket = (at: string): boolean => !!ticketOf(at);

  const open = (next: string): void => {
    const found = ticketOf(next);
    if (!found?.task.project) return;
    task.close();
    project.value = found.task.project;
    slug.value = next;
    const hasQa = sc.catalogue.value.some((one) => one.slug === Workstreams.qaOf(next));
    if (found.task.state === "review") tab.value = found.task.review !== "qa" && hasQa ? "qa" : "handoff";
    else tab.value = "description";
  };

  const routed = (): string | undefined => {
    const { key } = router.currentRoute.value.params;
    return typeof key === "string" ? key : undefined;
  };

  // A ticket's document puts whoever runs it in front, so leaving the ticket gives the front back to the page's conversation.
  const settle = (): void => {
    const key = routed();
    if (key) sc.sessionKey.value = key;
  };

  const toBoard = (): void => {
    slug.value = undefined;
    settle();
  };

  const close = (): void => {
    project.value = undefined;
    slug.value = undefined;
    settle();
  };

  const showBeside = (page: string): boolean => {
    if (slug.value) beside.value = page;
    return !!slug.value;
  };

  // Each action hands its failure back as a sentence, for the place that pressed it to show.
  const attempt = async (
    fallback: string,
    run: (fail: (error: unknown) => undefined) => Promise<unknown>,
  ): Promise<string | undefined> => {
    let failure: string | undefined;
    await run((error) => {
      failure = failLine(error, fallback);
      return undefined;
    });
    return failure;
  };

  const set = (at: string, fields: TicketSet): Promise<string | undefined> =>
    attempt("The ticket did not change", (fail) =>
      changes.change({
        slug: at,
        next: (task) => withFields(task, fields),
        send: () =>
          $fetch<TaskChanged>(`/api/tasks/${encodeURIComponent(at)}/ticket`, { method: "PUT", body: fields }).catch(
            fail,
          ),
      }),
    );

  const move = ({ slug: at, state, testing, reason }: TicketMove): Promise<string | undefined> =>
    attempt("The ticket did not move", (fail) =>
      changes.change({
        slug: at,
        next: (task) => ({ ...task, state, ...(testing ? { testing } : {}) }),
        send: () =>
          $fetch<TaskChanged>(`/api/tasks/${encodeURIComponent(at)}`, {
            method: "PATCH",
            body: { state, ...(testing ? { testing } : {}), ...(reason ? { reason } : {}) },
          }).catch(fail),
      }),
    );

  const judge = ({ slug: at, verdict, note }: TicketJudged): Promise<string | undefined> =>
    attempt(verdict === "pass" ? "The ticket was not signed off" : "The ticket did not go back", (fail) =>
      changes.change({
        slug: at,
        next: (task) => ({ ...task, ...Workstreams.judged(task, verdict) }),
        send: () =>
          $fetch<TaskChanged>(`/api/tasks/${encodeURIComponent(at)}/review`, {
            method: "POST",
            body: { verdict, ...(note ? { note } : {}) },
          }).catch(fail),
      }),
    );

  const file = async ({ title, bug }: TicketFiling): Promise<TicketFiled> => {
    const at = project.value;
    if (!at) return {};
    const draft = TicketHeld.draft({ title, project: at, bug });
    changes.keep(draft);
    let filed: (TaskChanged & { slug: string }) | undefined;
    const failure = await attempt("The ticket was not filed", async (fail) => {
      filed = await $fetch<TaskChanged & { slug: string }>("/api/tasks", {
        method: "POST",
        body: { title, project: at, ...(bug ? { bug: true } : {}) },
      }).catch(fail);
    });
    changes.drop(draft.slug);
    if (!filed) return failure ? { failure } : {};
    changes.land(filed.meta);
    return { slug: filed.slug };
  };

  const readHistory = async (): Promise<void> => {
    const at = slug.value;
    if (!at) return;
    const read = await $fetch<{ entries: HistoryEntry[] }>(`/api/tasks/${encodeURIComponent(at)}/history`).catch(
      () => undefined,
    );
    if (read && slug.value === at) entries.value = read.entries;
  };

  const readComments = async (): Promise<void> => {
    const at = slug.value;
    if (!at) return;
    const read = await $fetch<TicketComment[]>(`/api/tasks/${encodeURIComponent(at)}/comments`).catch(() => undefined);
    if (read && slug.value === at) comments.value = read;
  };

  const comment = (text: string): Promise<string | undefined> =>
    attempt("The comment was not kept", async (fail) => {
      const at = slug.value;
      if (!at) return;
      const read = await $fetch<TicketComment[]>(`/api/tasks/${encodeURIComponent(at)}/comments`, {
        method: "POST",
        body: { text },
      }).catch(fail);
      if (read && slug.value === at) comments.value = read;
    });

  watch(slug, () => {
    entries.value = [];
    comments.value = [];
    beside.value = undefined;
    void readHistory();
    void readComments();
  });

  events.on("task.changed", ({ data }: { data: { slug: string } }) => {
    if (data.slug === slug.value) void readHistory();
  });

  watch(
    () => task.slug,
    (opened) => {
      if (opened) close();
    },
  );
  watch(routed, close);

  return {
    beside,
    close,
    showBeside,
    columns,
    comment,
    comments,
    entries,
    file,
    isTicket,
    filter,
    judge,
    meta,
    move,
    open,
    openBoard,
    project,
    readHistory,
    set,
    slug,
    tab,
    tickets,
    toBoard,
    waiting,
  };
});
