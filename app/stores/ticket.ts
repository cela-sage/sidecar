import { TicketBoard } from "~/utils/ticket/board";
import { TicketHeld } from "~/utils/ticket/held";
import type { TaskChanged } from "~~/shared/types/desk";
import type { HistoryEntry, ReviewVerdict } from "~~/shared/types/history";
import type { FileContent, FileSave } from "~~/shared/types/files";
import type { ArtifactTask, Priority, TaskState, Tester, TicketLabel } from "~~/shared/types/task";
import type { TicketChat, TicketChatPick, TicketComment } from "~~/shared/types/ticket";
import { TicketSource } from "~~/shared/utils/ticket";
import { Workstreams } from "~~/shared/utils/workstream";
import type { BoardColumn, BoardFilter } from "~/utils/ticket/board";
import type { TaskMeta } from "~/utils/tasks";

export type TicketTab = "description" | "comments" | "subtasks" | "handoff" | "activity";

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
  const chrome = useChrome();
  const router = useRouter();
  const project = ref<string>();
  const slug = ref<string>();
  const tab = ref<TicketTab>("description");
  const filter = ref<BoardFilter>({});
  const entries = ref<HistoryEntry[]>([]);
  const chat = ref<TicketChat>();
  const comments = ref<TicketComment[]>([]);
  const beside = ref<string>();
  const events = useEvents();
  const isLive = computed((): boolean => !!chat.value?.isLive);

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
    tab.value = found.task.state === "review" ? "handoff" : "description";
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

  const failed =
    (fallback: string) =>
    (error: unknown): undefined => {
      chrome.toast(failReason(error) ?? fallback, "destructive");
    };

  const set = (at: string, fields: TicketSet): Promise<void> =>
    changes.change({
      slug: at,
      next: (task) => withFields(task, fields),
      send: () =>
        $fetch<TaskChanged>(`/api/tasks/${encodeURIComponent(at)}/ticket`, { method: "PUT", body: fields }).catch(
          failed("The ticket did not change"),
        ),
    });

  const move = ({ slug: at, state, testing, reason }: TicketMove): Promise<void> =>
    changes.change({
      slug: at,
      next: (task) => ({ ...task, state, ...(testing ? { testing } : {}) }),
      send: () =>
        $fetch<TaskChanged>(`/api/tasks/${encodeURIComponent(at)}`, {
          method: "PATCH",
          body: { state, ...(testing ? { testing } : {}), ...(reason ? { reason } : {}) },
        }).catch(failed("The ticket did not move")),
    });

  const judge = ({ slug: at, verdict, note }: TicketJudged): Promise<void> =>
    changes.change({
      slug: at,
      next: (task) => ({ ...task, ...Workstreams.judged(task, verdict) }),
      send: () =>
        $fetch<TaskChanged>(`/api/tasks/${encodeURIComponent(at)}/review`, {
          method: "POST",
          body: { verdict, ...(note ? { note } : {}) },
        }).catch(failed(verdict === "pass" ? "The ticket was not accepted" : "The ticket did not go back")),
    });

  const file = async ({ title, bug }: TicketFiling): Promise<string | undefined> => {
    const at = project.value;
    if (!at) return undefined;
    const draft = TicketHeld.draft({ title, project: at, bug });
    changes.keep(draft);
    const filed = await $fetch<TaskChanged & { slug: string }>("/api/tasks", {
      method: "POST",
      body: { title, project: at, ...(bug ? { bug: true } : {}) },
    }).catch(failed("The ticket was not filed"));
    changes.drop(draft.slug);
    if (!filed) return undefined;
    changes.land(filed.meta);
    return filed.slug;
  };

  const readHistory = async (): Promise<void> => {
    const at = slug.value;
    if (!at) return;
    const read = await $fetch<{ entries: HistoryEntry[] }>(`/api/tasks/${encodeURIComponent(at)}/history`).catch(
      () => undefined,
    );
    if (read && slug.value === at) entries.value = read.entries;
  };

  const readChat = async (): Promise<void> => {
    const at = slug.value;
    if (!at) return;
    const read = await $fetch<TicketChat>(`/api/tasks/${encodeURIComponent(at)}/chat`).catch(() => undefined);
    if (read && slug.value === at) chat.value = read;
  };

  const talk = async (failure: string, init: { method?: "POST" | "PUT"; body?: object } = {}): Promise<boolean> => {
    const at = slug.value;
    if (!at) return false;
    const sent = await $fetch<TicketChat>(`/api/tasks/${encodeURIComponent(at)}/chat`, init).catch(failed(failure));
    if (sent && slug.value === at) chat.value = sent;
    return !!sent;
  };

  const say = (text: string): Promise<boolean> =>
    talk("The assistant did not get that", { method: "POST", body: { text } });

  const again = (): Promise<boolean> =>
    talk("The assistant did not start again", { method: "POST", body: { again: true } });

  const pick = async (change: Partial<TicketChatPick>): Promise<void> => {
    const held = chat.value;
    if (!held) return;
    const { model = held.model, effort = held.effort } = change;
    await talk("The model did not change", { method: "PUT", body: { model, ...(effort ? { effort } : {}) } });
  };

  const readComments = async (): Promise<void> => {
    const at = slug.value;
    if (!at) return;
    const read = await $fetch<TicketComment[]>(`/api/tasks/${encodeURIComponent(at)}/comments`).catch(() => undefined);
    if (read && slug.value === at) comments.value = read;
  };

  const comment = async (text: string): Promise<boolean> => {
    const at = slug.value;
    if (!at) return false;
    const read = await $fetch<TicketComment[]>(`/api/tasks/${encodeURIComponent(at)}/comments`, {
      method: "POST",
      body: { text },
    }).catch(failed("The comment was not kept"));
    if (read && slug.value === at) comments.value = read;
    return !!read;
  };

  const take = async (proposal: string): Promise<void> => {
    const at = slug.value;
    if (!at) return;
    const base = `/api/artifacts/${encodeURIComponent(at)}/source`;
    const source = await $fetch<FileContent>(base).catch(() => undefined);
    if (!source || !("text" in source)) return chrome.toast("The description could not be read", "destructive");
    const saved = await $fetch<FileSave>(base, {
      method: "PUT",
      body: { base: source.hash, text: TicketSource.withBody(source.text, proposal) },
    }).catch(() => undefined);
    if (!saved?.saved) chrome.toast("The description did not change", "destructive");
  };

  watch(slug, () => {
    entries.value = [];
    chat.value = undefined;
    comments.value = [];
    beside.value = undefined;
    void readHistory();
    void readChat();
    void readComments();
  });

  events.on("task.changed", ({ data }: { data: { slug: string } }) => {
    if (data.slug === slug.value) void readHistory();
  });

  events.on("ticket.chat", ({ data }: { data: { slug: string } }) => {
    if (data.slug === slug.value) void readChat();
  });

  events.onReady(() => void readChat());

  watch(
    () => task.slug,
    (opened) => {
      if (opened) close();
    },
  );
  watch(routed, close);

  return {
    again,
    beside,
    chat,
    close,
    showBeside,
    columns,
    comment,
    comments,
    entries,
    file,
    isLive,
    isTicket,
    say,
    take,
    filter,
    judge,
    meta,
    move,
    open,
    openBoard,
    pick,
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
