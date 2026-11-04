import type { BlockedRow } from "~~/shared/types/blocked";
import type { Delivery } from "~~/shared/types/session";

export const $blocked = defineStore(() => {
  const chrome = useChrome();
  const rows = ref<BlockedRow[]>([]);

  const load = async (): Promise<void> => {
    const got = await $fetch<BlockedRow[]>("/api/blocked").catch(() => undefined);
    if (got) rows.value = got;
  };

  const act = async ({ id }: BlockedRow, verb: "approve" | "retry"): Promise<void> => {
    const sent = await $fetch<Delivery>(`/api/blocked/${encodeURIComponent(id)}/${verb}`, { method: "POST" }).catch(
      (error: unknown) => {
        chrome.toast(failReason(error) ?? "It did not reach the conversation", "destructive");
        return undefined;
      },
    );
    if (sent && !sent.delivered) chrome.toast("It did not reach the conversation, so try again in a moment", "destructive");
    await load();
  };

  const dismiss = async ({ id }: BlockedRow): Promise<void> => {
    await $fetch(`/api/blocked/${encodeURIComponent(id)}/dismiss`, { method: "POST" }).catch((error: unknown) =>
      chrome.toast(failReason(error) ?? "It is still here, so try again in a moment", "destructive"),
    );
    await load();
  };

  return {
    approve: (row: BlockedRow) => act(row, "approve"),
    dismiss,
    load,
    retry: (row: BlockedRow) => act(row, "retry"),
    rows,
  };
});
