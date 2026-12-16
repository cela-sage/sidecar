import type { ShellRun } from "~~/shared/types/shell";

export interface ShellPressed {
  key: string;
  command: string;
  isInBlock?: boolean;
}

export const $shell = defineStore(() => {
  const runs = ref<Partial<Record<string, ShellRun[]>>>({});
  const width = ref(0);
  const jumps = ref(0);
  const inBlocks = ref<string[]>([]);

  const pathOf = (key: string, rest = ""): string => `/api/sessions/${encodeURIComponent(key)}/shell${rest}`;

  const load = async (key: string): Promise<void> => {
    const got = await $fetch<ShellRun[]>(pathOf(key)).catch(() => undefined);
    if (got) runs.value = { ...runs.value, [key]: got };
  };

  const heard = (): void => {
    for (const key of Object.keys(runs.value)) void load(key);
  };

  const of = (key: string): ShellRun[] => runs.value[key] ?? [];

  // A run that did not start comes back as its sentence, and each place that pressed Run shows it.
  const run = async ({ key, command, isInBlock = false }: ShellPressed): Promise<string | undefined> => {
    jumps.value += 1;
    const cols = ShellTerminals.colsFor(width.value);
    let failure: string | undefined;
    const got = await $fetch<ShellRun>(pathOf(key), { method: "POST", body: { command, cols } }).catch(
      (error: unknown) => {
        failure = failReason(error) ?? "The command didn't start";
        return undefined;
      },
    );
    if (!got) return failure;
    if (isInBlock) inBlocks.value = [...inBlocks.value, got.id];
    await load(key);
    return undefined;
  };

  const act = async ({ key, id }: ShellRun, verb: "stop" | "cancel"): Promise<string | undefined> => {
    try {
      await $fetch(pathOf(key, `/${encodeURIComponent(id)}/${verb}`), { method: "POST" });
      return undefined;
    } catch (error) {
      return withNextStep(failReason(error) ?? `It didn't ${verb}`, "Press it again in a moment.");
    }
  };

  return {
    cancel: (one: ShellRun) => act(one, "cancel"),
    heard,
    inBlocks,
    jumps,
    load,
    of,
    run,
    stop: (one: ShellRun) => act(one, "stop"),
    width,
  };
});
