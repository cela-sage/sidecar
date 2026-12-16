import { useLocalStorage } from "@vueuse/core";
import type { DockTab } from "~~/shared/types/dock";
import type { RunConfig, RunGroup } from "~~/shared/types/runs";

export const $runs = defineStore(() => {
  const dock = $dock();
  const groups = ref<Partial<Record<string, RunGroup[]>>>({});
  const picked = useLocalStorage<Record<string, string>>("sc:run-picked", {});

  const load = async (project: string): Promise<void> => {
    const got = await $fetch<RunGroup[]>(`/api/runs/${encodeURIComponent(project)}`).catch(() => undefined);
    if (got) groups.value = { ...groups.value, [project]: got };
  };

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
  const start = async (project: string, config: RunConfig): Promise<string | undefined> => {
    picked.value = { ...picked.value, [project]: config.id };
    let refused: string | undefined;
    const tab = await $fetch<DockTab>(`/api/runs/${encodeURIComponent(project)}`, {
      method: "POST",
      body: { config: config.id, ...dock.size },
    }).catch((error: unknown) => {
      refused = failLine(error, `${config.name} didn't start.`);
      return undefined;
    });
    if (tab) dock.added(tab);
    return refused;
  };

  const stop = async (tab: DockTab): Promise<string | undefined> => {
    try {
      await $fetch(`/api/dock/${encodeURIComponent(tab.id)}/stop`, { method: "POST" });
      return undefined;
    } catch (error) {
      return failLine(error, `${tab.title} didn't stop.`);
    }
  };

  return { groupsOf, load, pickedOf, start, stop, tabOf };
});
