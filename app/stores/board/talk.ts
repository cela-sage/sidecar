import type { FileContent } from "~~/shared/types/file";
import type { TicketChat, TicketComment } from "~~/shared/types/ticket";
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

  const { run: readHistory } = useAction(api.workstream.history);
  const { run: readComments } = useAction(api.ticket.comments);
  const { run: readChat } = useAction(api.ticket.chat);
  const { run: readSource } = useAction(api.artifact.source);
  const { run: saveSource } = useAction(api.artifact.save);
  const { run: sendComment } = useAction(api.ticket.comment);
  const { run: sendTalk } = useAction(api.ticket.say);
  const isDrafting = computed(() => ticket.meta?.task.state === "backlog");
  const isSending = computed(() => held.value.length > 0);
  const isWriting = computed(() => chat.value.isLive);
  const page = computed(() => TicketBody.of(source.value));
  const said = computed(() => [...comments.value, ...held.value]);

  const read = async (): Promise<void> => {
    const at = ticket.slug;
    if (!at) return;
    const [history, notes, turns, content] = await Promise.all([
      readHistory(at).catch(() => undefined),
      readComments(at).catch(() => undefined),
      readChat(at).catch(() => undefined),
      readSource(at).catch(() => undefined),
    ]);
    if (ticket.slug !== at) return;
    entries.value = history ?? entries.value;
    comments.value = notes ?? comments.value;
    chat.value = turns ?? chat.value;
    source.value = content ?? source.value;
    isRead.value = true;
  };

  const talk = async (at: string, body: { text: string } | { again: true }): Promise<void> => {
    const turns = await sendTalk(at, body);
    if (ticket.slug === at) chat.value = turns;
  };

  const comment = async (at: string, text: string): Promise<void> => {
    const { comments: all, missed } = await sendComment(at, text);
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
    failure.value = undefined;
    const now = await readSource(at).catch(() => undefined);
    const saved =
      now && "text" in now
        ? await saveSource(at, { base: now.hash, text: TicketSource.withBody(now.text, proposal) }).catch(
            () => undefined,
          )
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
