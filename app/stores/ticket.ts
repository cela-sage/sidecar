import { TicketBoard } from "~/utils/ticket/board";
import type { TaskAssigned } from "~~/shared/types/desk";
import type { HistoryEntry, ReviewVerdict } from "~~/shared/types/history";
import type { FileContent, FileSave } from "~~/shared/types/files";
import type { Priority, TaskState, Tester, TicketLabel } from "~~/shared/types/task";
import type { TicketChat, TicketChatPick, TicketComment } from "~~/shared/types/ticket";
import { TicketSource } from "~~/shared/utils/ticket";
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

  const tickets = computed((): TaskMeta[] =>
    project.value ? TicketBoard.ticketsOf(sc.catalogue.value, project.value) : [],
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
    sc.catalogue.value.filter(TicketBoard.isTicket).find((one) => one.slug === at);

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
    (error: unknown): void =>
      chrome.toast(failReason(error) ?? fallback, "destructive");

  const set = async (at: string, fields: TicketSet): Promise<void> => {
    await $fetch<TaskAssigned>(`/api/tasks/${encodeURIComponent(at)}/ticket`, { method: "PUT", body: fields }).catch(
      failed("The ticket did not change"),
    );
    await task.readTasks();
  };

  const move = async ({ slug: at, state, testing, reason }: TicketMove): Promise<void> => {
    await $fetch<TaskAssigned>(`/api/tasks/${encodeURIComponent(at)}`, {
      method: "PATCH",
      body: { state, ...(testing ? { testing } : {}), ...(reason ? { reason } : {}) },
    }).catch(failed("The ticket did not move"));
    await task.readTasks();
  };

  const judge = async ({ slug: at, verdict, note }: TicketJudged): Promise<void> => {
    await $fetch<TaskAssigned>(`/api/tasks/${encodeURIComponent(at)}/review`, {
      method: "POST",
      body: { verdict, ...(note ? { note } : {}) },
    }).catch(failed(verdict === "pass" ? "The ticket was not accepted" : "The ticket did not go back"));
    await task.readTasks();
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

  const say = async (text: string): Promise<boolean> => {
    const at = slug.value;
    if (!at) return false;
    const said = await $fetch<TicketChat>(`/api/tasks/${encodeURIComponent(at)}/chat`, {
      method: "POST",
      body: { text },
    }).catch(failed("The assistant did not get that"));
    if (said && slug.value === at) chat.value = said;
    return !!said;
  };

  const pick = async (change: Partial<TicketChatPick>): Promise<void> => {
    const at = slug.value;
    const held = chat.value;
    if (!at || !held) return;
    const { model = held.model, effort = held.effort } = change;
    const chosen = await $fetch<TicketChat>(`/api/tasks/${encodeURIComponent(at)}/chat`, {
      method: "PUT",
      body: { model, ...(effort ? { effort } : {}) },
    }).catch(failed("The model did not change"));
    if (chosen && slug.value === at) chat.value = chosen;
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
    beside,
    chat,
    close,
    showBeside,
    columns,
    comment,
    comments,
    entries,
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
