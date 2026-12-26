import { createSharedComposable } from "@vueuse/core";
import type { ComputedRef } from "vue";
import type { OrgConversation, OrgTree } from "~/utils/org/seat";

export const useOrgTree = createSharedComposable((): ComputedRef<OrgTree> => {
  const sidecar = $sidecar();
  const task = $task();
  const desk = $desk();
  const { busy, seen, stopped } = $conversation();
  const raised = $raised();
  const saved = $saved();
  const order = $orgOrder();
  return computed(() => {
    const { left } = $leaving();
    return Org.treeOf({
      sessions: sidecar.sessions.filter(({ key }) => !left.has(key)),
      catalogue: sidecar.catalogue.filter(({ slug }) => !left.has(slug)),
      projects: task.projects,
      asking: desk.asks.flatMap((ask) => (ask.kind === "escalation" && ask.from ? [ask.from] : [])),
      busy: busy.keys,
      unseen: Object.keys(seen.keys),
      raised: raised.slugs,
      channels: raised.summaries,
      seen: saved.channel.seen,
      failed: stopped.rows.map((row) => row.key),
      order: order.saved,
    });
  });
});

// The tree waits for every input that moves its rows or opens a domain, so it is laid out once and a still pointer stays on its row.
export const useOrgTreeLoaded = (): ComputedRef<boolean> => {
  const sidecar = $sidecar();
  const task = $task();
  const { busy, seen, stopped } = $conversation();
  const raised = $raised();
  return computed(
    () =>
      sidecar.ready && task.areProjectsLoaded && busy.isLoaded && seen.isLoaded && raised.isLoaded && stopped.isLoaded,
  );
};

export const useCarriedRow = (): ComputedRef<OrgConversation | undefined> => {
  const desk = $desk();
  const tree = useOrgTree();
  return computed(() =>
    tree.value.projects.flatMap((one) => one.conversations).find((one) => one.key === desk.carrying),
  );
};
