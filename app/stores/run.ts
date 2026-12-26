import type { DockTab } from "~~/shared/types/dock";
import type { RunConfig, RunGroup } from "~~/shared/types/run";

export const $runs = defineStore(() => {
  const dock = $dock();
  const { book: groups, read: load } = useApiBook(api.run.list);
  const { run: startRun } = useAction(api.run.start);
  const { run: stopRun } = useAction(api.dock.stop);
  const saved = $saved();

  const groupsOf = (project: string): RunGroup[] => groups.value[project] ?? [];

  const pickedOf = (project: string): RunConfig | undefined => {
    const configs = groupsOf(project).flatMap((group) => group.configs);
    return (
      configs.find((one) => one.id === saved.project.run[project]) ??
      configs.find((one) => one.name === "dev") ??
      configs[0]
    );
  };

  const tabOf = (project: string, config: string): DockTab | undefined =>
    dock.tabs.find((one) => one.kind === "run" && one.project === project && one.config === config);

  // A refusal comes back as its sentence, which the strip shows beside the run that was pressed.
  const start = (project: string, config: RunConfig): Promise<string | undefined> => {
    saved.project.run = { ...saved.project.run, [project]: config.id };
    return failureOf(
      async () => dock.added(await startRun(project, { config: config.id, ...dock.size })),
      (error) => failLine(error, `${config.name} didn't start.`),
    );
  };

  const configOf = (tab: DockTab): RunConfig | undefined =>
    groupsOf(tab.project)
      .flatMap((group) => group.configs)
      .find((one) => one.id === tab.config);

  const stop = (tab: DockTab): Promise<string | undefined> =>
    failureOf(
      () => stopRun(tab.id),
      (error) => failLine(error, `${tab.title} didn't stop.`),
    );

  return { configOf, groupsOf, load, pickedOf, start, stop, tabOf };
});
