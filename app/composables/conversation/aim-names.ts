import { Handles } from "~~/shared/utils/handles";
import { Seated } from "~~/shared/utils/seated";

export const useAimNames = (): AimNames => {
  const sidecar = $sidecar();
  const task = $task();

  const agent = (written: string): string | undefined => {
    const word = written.toLowerCase();
    if (word === Handles.USER) return "you";
    if (word === Handles.ALL) return "everyone";
    const session =
      sidecar.sessionOf(word) ?? sidecar.sessions.find((one) => Seated.nameOf(one).toLowerCase() === word);
    return session && Seated.nameOf(session);
  };

  return {
    agent,
    place: (slug) => Tasks.nameOf(sidecar.catalogue, slug).name,
    project: (key) => task.projects.find((one) => one.key === key)?.name,
  };
};
