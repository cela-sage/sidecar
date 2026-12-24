import type { FileContent, FileSave } from "~~/shared/types/file";
import type { TicketChat, TicketComment, TicketCommented } from "~~/shared/types/ticket";
import type { HistoryEntry } from "~~/shared/types/workstream/history";
import { TicketSource } from "~~/shared/utils/ticket/source";
import { TicketBody } from "~/utils/ticket/body";

const NOTHING: TicketChat = { isLive: false, turns: [] };

/** What is said on the open ticket. Until it starts, its description is written with you there, and from then on the words go to whoever has it. */
export const $ticketTalk = defineStore(() => {
  const ticket = $ticket();
  const events = useEvents();
  const chat = ref<TicketChat>(NOTHING);
  const comments = ref<TicketComment[]>([]);
  const entries = ref<HistoryEntry[]>([]);
  const held = ref<TicketComment[]>([]);
  const source = ref<FileContent>();
  const draft = ref("");
  const failure = ref<string>();
  const isRead = ref(false);

  const pathOf = (at: string, what: string): string => `/api/tasks/${encodeURIComponent(at)}/${what}`;
  const sourceOf = (at: string): string => `/api/artifacts/${encodeURIComponent(at)}/source`;
  const isDrafting = computed(() => ticket.meta?.task.state === "backlog");
  const isSending = computed(() => held.value.length > 0);
  const isWriting = computed(() => chat.value.isLive);
  const page = computed(() => TicketBody.of(source.value));
  const said = computed(() => [...comments.value, ...held.value]);

  const read = async (): Promise<void> => {
    const at = ticket.slug;
    if (!at) return;
    const [history, notes, turns, content] = await Promise.all([
      $fetch<{ entries: HistoryEntry[] }>(pathOf(at, "history")).catch(() => undefined),
      $fetch<TicketComment[]>(pathOf(at, "comments")).catch(() => undefined),
      $fetch<TicketChat>(pathOf(at, "chat")).catch(() => undefined),
      $fetch<FileContent>(sourceOf(at)).catch(() => undefined),
    ]);
    if (ticket.slug !== at) return;
    entries.value = history?.entries ?? entries.value;
    comments.value = notes ?? comments.value;
    chat.value = turns ?? chat.value;
    source.value = content ?? source.value;
    isRead.value = true;
  };

  const talk = async (at: string, body: { text: string } | { again: true }): Promise<void> => {
    const turns = await $fetch<TicketChat>(pathOf(at, "chat"), { method: "POST", body });
    if (ticket.slug === at) chat.value = turns;
  };

  const comment = async (at: string, text: string): Promise<void> => {
    const { comments: all, missed } = await $fetch<TicketCommented>(pathOf(at, "comments"), {
      method: "POST",
      body: { text },
    });
    if (ticket.slug !== at) return;
    comments.value = all;
    if (missed.length) failure.value = `Did not reach ${andList(missed)}`;
  };

  /** Says it at once and sends it behind, so the words are yours again only if they did not go. */
  const say = async (text: string): Promise<boolean> => {
    const at = ticket.slug;
    if (!at) return false;
    const mine: TicketComment = { at: new Date().toISOString(), id: `held:${Date.now()}`, text, who: "YOU" };
    failure.value = undefined;
    held.value = [...held.value, mine];
    try {
      await (isDrafting.value ? talk(at, { text }) : comment(at, text));
      return true;
    } catch (error) {
      failure.value = failLine(error, "That did not send");
      return false;
    } finally {
      held.value = held.value.filter((one) => one.id !== mine.id);
    }
  };

  const again = async (): Promise<void> => {
    const at = ticket.slug;
    if (at)
      await talk(at, { again: true }).catch((error) => (failure.value = failLine(error, "It did not start again")));
  };

  /** Puts a description that was offered in the ticket's own, for one that changed under it while it was written. */
  const take = async (proposal: string): Promise<void> => {
    const at = ticket.slug;
    if (!at) return;
    const base = sourceOf(at);
    failure.value = undefined;
    const now = await $fetch<FileContent>(base).catch(() => undefined);
    const saved =
      now && "text" in now
        ? await $fetch<FileSave>(base, {
            method: "PUT",
            body: { base: now.hash, text: TicketSource.withBody(now.text, proposal) },
          }).catch(() => undefined)
        : undefined;
    if (!saved?.saved) failure.value = "The page did not change";
  };

  watch(
    () => ticket.slug,
    () => {
      chat.value = NOTHING;
      comments.value = [];
      entries.value = [];
      held.value = [];
      draft.value = "";
      failure.value = undefined;
      source.value = undefined;
      isRead.value = false;
      void read();
    },
    { immediate: true },
  );

  const heard = ({ data }: { data: { slug: string } }): void => {
    if (data.slug === ticket.slug) void read();
  };
  events.on("task.changed", heard);
  events.on("ticket.chat", heard);
  events.onReady(() => void read());
  useArtifactChanges(
    () => ticket.slug,
    () => void read(),
  );

  return { again, chat, draft, entries, failure, isDrafting, isRead, isSending, isWriting, page, said, say, take };
});
