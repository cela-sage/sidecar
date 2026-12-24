import { useLocalStorage } from "@vueuse/core";
import type { DockTab } from "~~/shared/types/dock";
import type { RunConfig, RunGroup } from "~~/shared/types/run";

export const $runs = defineStore(() => {
  const dock = $dock();
  const { book: groups, read: load } = useApiBook(api.run.list);
  const { run: startRun } = useAction(api.run.start);
  const { run: stopRun } = useAction(api.dock.stop);
  const picked = useLocalStorage<Record<string, string>>("sc:run-picked", {});

  const groupsOf = (project: string): RunGroup[] => groups.value[project] ?? [];

  const pickedOf = (project: string): RunConfig | undefined => {
    const configs = groupsOf(project).flatMap((group) => group.configs);
    return (
      configs.find((one) => one.id === picked.value[project]) ?? configs.find((one) => one.name === "dev") ?? configs[0]
    );
  };

  const tabOf = (project: string, config: string): DockTab | undefined =>
    dock.tabs.find((one) => one.kind === "run" && one.project === project && one.config === config);

  // A refusal comes back as its sentence, which the Run pill that was pressed shows as its failed state.
  const start = (project: string, config: RunConfig): Promise<string | undefined> => {
    picked.value = { ...picked.value, [project]: config.id };
    return failureOf(
      async () => dock.added(await startRun(project, { config: config.id, ...dock.size })),
      (error) => failLine(error, `${config.name} didn't start.`),
    );
  };

  const stop = (tab: DockTab): Promise<string | undefined> =>
    failureOf(
      () => stopRun(tab.id),
      (error) => failLine(error, `${tab.title} didn't stop.`),
    );

  return { groupsOf, load, pickedOf, start, stop, tabOf };
});
