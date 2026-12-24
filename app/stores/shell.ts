import type { ShellRun } from "~~/shared/types/shell";

export interface ShellPressed {
  key: string;
  command: string;
  isInBlock?: boolean;
}

export const $shell = defineStore(() => {
  const { book: runs, read: load } = useApiBook(api.shell.list);
  const { run: start } = useAction(api.shell.start);
  const { run: send } = useAction(api.shell.act);
  const width = ref(0);
  const jumps = ref(0);
  const inBlocks = ref<string[]>([]);

  const heard = (): void => {
    for (const key of Object.keys(runs.value)) void load(key);
  };

  const of = (key: string): ShellRun[] => runs.value[key] ?? [];

  // A run that did not start comes back as its sentence, and each place that pressed Run shows it.
  const run = ({ key, command, isInBlock = false }: ShellPressed): Promise<string | undefined> => {
    jumps.value += 1;
    const cols = ShellTerminals.colsFor(width.value);
    return failureOf(
      async () => {
        const { id } = await start(key, { command, cols });
        if (isInBlock) inBlocks.value = [...inBlocks.value, id];
        await load(key);
      },
      (error) => failReason(error) ?? "The command didn't start",
    );
  };

  const act = ({ key, id }: ShellRun, verb: "stop" | "cancel"): Promise<string | undefined> =>
    failureOf(
      () => send({ id, key, verb }),
      (error) => withNextStep(failReason(error) ?? `It didn't ${verb}`, "Press it again in a moment."),
    );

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
