import { useLocalStorage } from "@vueuse/core";
import type { Project } from "~~/shared/types/task";

// The front itself is watched beside its project, so a pick gives way when you move to another conversation of the same project.
export const $frontProject = defineStore(() => {
  const sc = useSidecar();
  const task = $task();
  const ticket = $ticket();
  const tree = useOrgTree();
  const held = useLocalStorage("sc:project", "");

  const inFront = (): string | undefined => {
    if (ticket.project) return ticket.project;
    if (task.slug) return sc.catalogue.value.find((one) => one.slug === task.slug)?.task?.project;
    const key = sc.sessionKey.value;
    return key ? Org.placeOf(tree.value, key)?.group?.project.key : undefined;
  };

  watch(
    [inFront, () => sc.sessionKey.value, () => task.slug],
    ([key]) => {
      if (key) held.value = key;
    },
    { immediate: true },
  );

  const project = computed(
    (): Project | undefined => task.projects.find((one) => one.key === held.value) ?? task.projects[0],
  );
  const home = computed((): Project | undefined => task.projects.find((one) => one.key === inFront()));

  const pick = (key: string): void => {
    held.value = key;
  };

  return { home, project, pick };
});
