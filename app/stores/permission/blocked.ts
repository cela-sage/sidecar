import type { BlockedRow } from "~~/shared/types/permission";
import type { Delivery } from "~~/shared/types/conversation/status";

export const $blocked = defineStore(() => {
  const rows = ref<BlockedRow[]>([]);
  const pressed = ref<string[]>([]);

  const load = async (): Promise<void> => {
    const got = await $fetch<BlockedRow[]>("/api/blocked").catch(() => undefined);
    if (got) rows.value = got;
  };

  const failures = ref<Partial<Record<string, string>>>({});
  // A row's failed Approve or Dismiss stays under it, and the next press on that row clears it.
  const failOn = (id: string, failure?: string): void => {
    failures.value = { ...failures.value, [id]: failure };
  };

  const approve = async ({ id }: BlockedRow): Promise<void> => {
    if (pressed.value.includes(id)) return;
    failOn(id);
    pressed.value.push(id);
    const sent = await $fetch<Delivery>(`/api/blocked/${encodeURIComponent(id)}/approve`, { method: "POST" }).catch(
      (error: unknown) => {
        failOn(id, failLine(error, "It did not reach the conversation"));
        return undefined;
      },
    );
    if (sent && !sent.delivered) failOn(id, "It did not reach the conversation. Try again in a moment.");
    await load();
    pressed.value = pressed.value.filter((one) => one !== id);
  };

  const dismiss = async ({ id }: BlockedRow): Promise<void> => {
    failOn(id);
    await $fetch(`/api/blocked/${encodeURIComponent(id)}/dismiss`, { method: "POST" }).catch((error: unknown) =>
      failOn(id, withNextStep(failLine(error, "It is still here"), "Dismiss it again in a moment.")),
    );
    await load();
  };

  return { approve, dismiss, failures, load, pressed, rows };
});
