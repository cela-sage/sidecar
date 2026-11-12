import type { Delivery } from "~~/shared/types/session";

export interface DeliverOptions {
  text: string;
  key?: string;
  slug?: string;
}

const FAILED: Record<Exclude<Delivery, { delivered: true }>["reason"], string> = {
  "no-live-session": "This conversation isn't running and didn't wake, so the notes stay in the tray.",
  "refused-by-inbox": "The conversation refused the notes. They stay in the tray, try again in a moment.",
  "mod-not-ready": "This conversation hasn't finished starting, so the notes stay in the tray. Try again in a moment.",
  "dropped-as-repeat":
    "Claude Code dropped the notes as a repeat of your last message, so they stay in the tray. Change them and send again.",
};

// One sender for the dock and the grown sheet, so a press in one cannot ride while the other's is in flight.
export const $notes = defineStore(() => {
  const sc = useSidecar();
  const tray = useTray();
  const chrome = useChrome();
  const isSending = ref(false);
  const isWaking = ref(false);
  const sendingLabel = computed(() => (isWaking.value ? "Waking…" : "Sending…"));

  const deliver = async ({ text, key = sc.sessionKey.value, slug }: DeliverOptions): Promise<Delivery | undefined> => {
    if (!key || !text || isSending.value) return undefined;
    isSending.value = true;
    isWaking.value = isOffline(sc.sessions.value, key);
    try {
      return await $fetch<Delivery>(`/api/sessions/${encodeURIComponent(key)}/message`, {
        body: { text, ...(slug ? { slug } : {}) },
        method: "POST",
      });
    } catch {
      chrome.toast("The sidecar could not reach its server.", "destructive");
      return undefined;
    } finally {
      isSending.value = false;
      isWaking.value = false;
    }
  };

  // Claude Code is the chat, so the sidecar only hands over what was left on a page or a line.
  const send = async (): Promise<void> => {
    const handover = tray.handOver("");
    const reply = await deliver({ text: handover.text });
    if (!reply) return;
    if (!reply.delivered) return chrome.toast(FAILED[reply.reason], "warning");
    handover.settle();
    chrome.toast("Sent to Claude", "success");
  };

  return { deliver, isSending, send, sendingLabel };
});
