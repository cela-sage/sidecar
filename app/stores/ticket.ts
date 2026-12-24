import { useLocalStorage } from "@vueuse/core";
import { TicketBoard } from "~/utils/ticket/board";
import { TicketHeld } from "~/utils/ticket/held";
import type { TaskChanged } from "~~/shared/types/desk";
import type { ReviewVerdict } from "~~/shared/types/workstream/history";
import type { ArtifactTask, Priority, TaskState, Tester, TicketLabel } from "~~/shared/types/workstream/state";
import { Workstreams } from "~~/shared/utils/workstream/name";
import type { BoardColumn, BoardFilter } from "~/utils/ticket/board";
import type { TaskMeta } from "~/utils/workstream/look";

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

const GONE_MS = 6000;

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
  const chrome = useChrome();
  const router = useRouter();
  const project = ref<string>();
  const slug = ref<string>();
  const filter = ref<BoardFilter>({});
  const beside = ref<string>();
  const leaving = ref<string>();
  const testers = useLocalStorage<Tester[]>("sc:testers", ["qa", "you"]);

  const changes = $changes();
  const tickets = computed((): TaskMeta[] =>
    project.value ? TicketBoard.ticketsOf(changes.listed, project.value) : [],
  );
  const columns = computed((): BoardColumn[] => TicketBoard.columnsOf(tickets.value, filter.value));
  const meta = computed((): TaskMeta | undefined => tickets.value.find((one) => one.slug === slug.value));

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
  };

  const routed = (): string | undefined => {
    const { key } = router.currentRoute.value.params;
    return typeof key === "string" && key ? key : undefined;
  };

  // A ticket's document puts whoever runs it in front, so leaving the ticket gives the front back to the page's conversation.
  const settle = (): void => {
    sc.sessionKey.value = routed();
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

  /** Hands a ticket to its team's lead, as settled as it is. */
  const start = async ({ slug: at, task: one }: TaskMeta): Promise<string | undefined> => {
    if (!one.team) return "Pick its team first";
    const failure = Workstreams.isReady(one) ? undefined : await set(at, { label: "refined" });
    return failure ?? move({ slug: at, state: "todo", testing: testers.value });
  };

  // Its lead starts on the description right away, which is what the first label does.
  const file = async (title: string): Promise<string | undefined> => {
    const at = project.value;
    if (!at) return undefined;
    const draft = TicketHeld.draft({ title, project: at });
    changes.keep(draft);
    let filed: (TaskChanged & { slug: string }) | undefined;
    const failure = await attempt("The ticket was not filed", async (fail) => {
      filed = await $fetch<TaskChanged & { slug: string }>("/api/tasks", {
        method: "POST",
        body: { title, project: at },
      }).catch(fail);
    });
    changes.drop(draft.slug);
    if (!filed) return failure;
    changes.land(filed.meta);
    return set(filed.slug, { label: "refine" });
  };

  let forgetting: ReturnType<typeof setTimeout> | undefined;

  const forget = async (): Promise<void> => {
    clearTimeout(forgetting);
    const at = leaving.value;
    if (!at) return;
    const failure = await attempt("The ticket was not deleted", (fail) =>
      $fetch(`/api/tasks/${encodeURIComponent(at)}`, { method: "DELETE" }).catch(fail),
    );
    if (failure) chrome.toast(failure, "destructive");
    else sc.catalogue.value = sc.catalogue.value.filter((one) => one.slug !== at);
    if (leaving.value === at) leaving.value = undefined;
  };

  const remove = async (at: string): Promise<void> => {
    if (slug.value === at) toBoard();
    if (leaving.value) await forget();
    leaving.value = at;
    forgetting = setTimeout(() => void forget(), GONE_MS);
  };

  const keep = (): void => {
    clearTimeout(forgetting);
    leaving.value = undefined;
  };

  watch(slug, () => (beside.value = undefined));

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
    columns,
    file,
    filter,
    isTicket,
    judge,
    keep,
    leaving,
    meta,
    move,
    open,
    openBoard,
    project,
    remove,
    set,
    showBeside,
    slug,
    start,
    testers,
    tickets,
    toBoard,
  };
});
