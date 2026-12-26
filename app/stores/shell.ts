import type { ShellRun } from "~~/shared/types/shell";

export interface ShellPressed {
  key: string;
  command: string;
  message?: string;
}

export const $shell = defineStore(() => {
  const { book: runs, read: load } = useApiBook(api.shell.list);
  const { run: start } = useAction(api.shell.start);
  const { run: end } = useAction(api.shell.stop);

  const heard = ({ key }: { key: string }): void => {
    if (runs.value[key]) void load(key);
  };

  const reload = (): void => {
    for (const key of Object.keys(runs.value)) void load(key);
  };

  const of = (key: string): ShellRun[] => runs.value[key] ?? [];

  // A command that did not start comes back as its sentence, and each place that pressed Run shows it.
  const run = ({ key, command, message }: ShellPressed): Promise<string | undefined> =>
    failureOf(
      async () => {
        await start(key, { command, ...filled({ message }) });
        await load(key);
      },
      (error) => asSentence(failReason(error) ?? "The command didn't start"),
    );

  const stop = (one: ShellRun): Promise<string | undefined> =>
    failureOf(
      () => end(one),
      (error) => withNextStep(failReason(error) ?? "It didn't stop", "Press it again in a moment."),
    );

  return { heard, load, of, reload, run, stop };
});
