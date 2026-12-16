import type { FileContent, FileSave } from "~~/shared/types/files";
import type { TicketChat, TicketChatPick } from "~~/shared/types/ticket";
import { TicketSource } from "~~/shared/utils/ticket";

interface TalkInit {
  method?: "POST" | "PUT";
  body?: object;
}

// The open ticket's assistant: its turns, its model, and a proposal taken into the description, each handing its failure back as a sentence.
export const $boardAssistant = defineStore(() => {
  const ticket = $ticket();
  const events = useEvents();
  const chat = ref<TicketChat>();
  const isLive = computed((): boolean => !!chat.value?.isLive);

  const readChat = async (): Promise<void> => {
    const at = ticket.slug;
    if (!at) return;
    const read = await $fetch<TicketChat>(`/api/tasks/${encodeURIComponent(at)}/chat`).catch(() => undefined);
    if (read && ticket.slug === at) chat.value = read;
  };

  const talk = async (fallback: string, init: TalkInit = {}): Promise<string | undefined> => {
    const at = ticket.slug;
    if (!at) return undefined;
    try {
      const sent = await $fetch<TicketChat>(`/api/tasks/${encodeURIComponent(at)}/chat`, init);
      if (ticket.slug === at) chat.value = sent;
      return undefined;
    } catch (error) {
      return failLine(error, fallback);
    }
  };

  const say = (text: string): Promise<string | undefined> =>
    talk("The assistant did not get that", { method: "POST", body: { text } });

  const again = (): Promise<string | undefined> =>
    talk("The assistant did not start again", { method: "POST", body: { again: true } });

  const pick = async (change: Partial<TicketChatPick>): Promise<string | undefined> => {
    const held = chat.value;
    if (!held) return undefined;
    const { model = held.model, effort = held.effort } = change;
    return talk("The model did not change", { method: "PUT", body: { model, ...(effort ? { effort } : {}) } });
  };

  const take = async (proposal: string): Promise<string | undefined> => {
    const at = ticket.slug;
    if (!at) return undefined;
    const base = `/api/artifacts/${encodeURIComponent(at)}/source`;
    const source = await $fetch<FileContent>(base).catch(() => undefined);
    if (!source || !("text" in source)) return "The description could not be read.";
    const saved = await $fetch<FileSave>(base, {
      method: "PUT",
      body: { base: source.hash, text: TicketSource.withBody(source.text, proposal) },
    }).catch(() => undefined);
    return saved?.saved ? undefined : "The description did not change.";
  };

  watch(
    () => ticket.slug,
    () => {
      chat.value = undefined;
      void readChat();
    },
  );

  events.on("ticket.chat", ({ data }: { data: { slug: string } }) => {
    if (data.slug === ticket.slug) void readChat();
  });

  events.onReady(() => void readChat());

  return { again, chat, isLive, pick, say, take };
});
