import type { BlockedRow } from "~~/shared/types/permission";

export const $blocked = defineStore(() => {
  const { data: rows, refresh: load } = useApi(api.permission.blocked, { default: () => [], immediate: false });
  const { run: sendApproval } = useAction(api.permission.approve);
  const { run: sendDismissal } = useAction(api.permission.dismiss);
  const pressed = ref<string[]>([]);

  const failures = ref<Partial<Record<string, string>>>({});
  // A row's failed Approve or Dismiss stays under it, and the next press on that row clears it.
  const failOn = (id: string, failure?: string): void => {
    failures.value = { ...failures.value, [id]: failure };
  };

  const approve = async ({ id }: BlockedRow): Promise<void> => {
    if (pressed.value.includes(id)) return;
    failOn(id);
    pressed.value.push(id);
    const sent = await sendApproval(id).catch((error: unknown) => {
      failOn(id, failLine(error, "It did not reach the conversation"));
      return undefined;
    });
    if (sent && !sent.delivered) failOn(id, "It did not reach the conversation. Try again in a moment.");
    await load();
    pressed.value = pressed.value.filter((one) => one !== id);
  };

  const dismiss = async ({ id }: BlockedRow): Promise<void> => {
    failOn(id);
    await sendDismissal(id).catch((error: unknown) =>
      failOn(id, withNextStep(failLine(error, "It is still here"), "Dismiss it again in a moment.")),
    );
    await load();
  };

  return { approve, dismiss, failures, load, pressed, rows };
});
