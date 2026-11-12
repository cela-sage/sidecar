import type { Project } from "~~/shared/types/task";
import { Titles } from "~~/shared/utils/titles";

export const useFrontProject = (): ComputedRef<Project | undefined> => {
  const sc = useSidecar();
  const task = $task();
  const ticket = $ticket();

  const keyOf = (): string | undefined => {
    if (ticket.project) return ticket.project;
    const channel = task.slug ? sc.catalogue.value.find((one) => one.slug === task.slug) : undefined;
    return channel?.task?.project;
  };

  const tokenOf = (): string | undefined => {
    const session = sc.sessions.value.find((one) => one.key === sc.sessionKey.value);
    return session?.name ? Titles.parse(session.name)?.token.toLowerCase() : undefined;
  };

  return computed(() => {
    const key = keyOf();
    if (key) return task.projects.find((one) => one.key === key);
    const token = task.slug ? undefined : tokenOf();
    return token ? task.projects.find((one) => one.token.toLowerCase() === token) : undefined;
  });
};
