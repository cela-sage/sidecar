import type { CodeAgent } from "~~/shared/types/code";

/** Who to tell about the file that is open: the agent whose work it is, or the Project Lead in the user's own folder. */
export const useCodeHearer = (): ComputedRef<CodeAgent | undefined> => {
  const { branches, place, tabs } = $code();
  const { lead } = $project();
  return computed(() => {
    const { agent, version } = tabs.current ?? {};
    if (agent) return agent;
    const { path } = branches.opened;
    const its = branches.all.find(({ tree }) => tree?.path === path)?.agent;
    if (its) return its;
    const isYours = version?.kind !== "commit" && version?.kind !== "branch" && path === place.folder;
    return isYours && lead.key ? { face: lead.look, key: lead.key, role: "PL" } : undefined;
  });
};
