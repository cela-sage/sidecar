import type { DismissalChanged } from "~~/shared/types/events";
import type { Project } from "~~/shared/types/workstream/state";
import type { Rise } from "~/utils/project";

/** The project that goes: its people leave, then it is gone and the last screen waits for the user, who presses on. */
export type LeavingProject = { phase: "idle" } | { phase: "closing" | "gone" | "leaving"; project: Project };

export interface LeavingAgent {
  name: string;
  /** Who they answered to, where the window and their ink go. */
  above?: string;
}

/** What the user agreed to remove, from the moment it starts to go. With less motion a project shows only its last screen. */
export const $leaving = defineStore(() => {
  const sidecar = $sidecar();
  const task = $task();
  const front = $frontProject();
  const toasts = $toasts();
  const { flow } = $project();
  const tree = useOrgTree();
  const show = shallowRef<LeavingProject>({ phase: "idle" });
  const agents = shallowRef(new Map<string, LeavingAgent>());
  const places = shallowRef(new Set<string>());
  const rises = shallowRef(new Map<string, Rise>());

  const project = computed(() => (show.value.phase === "idle" ? undefined : show.value.project));
  const isShown = computed(() => !!project.value && (show.value.phase !== "leaving" || !Motion.isReduced()));

  const isOf = (key: string): boolean => project.value?.key === key;

  const next = (phase: "closing" | "gone" | "idle"): void => {
    if (phase === "idle") show.value = { phase };
    else if (project.value) show.value = { phase, project: project.value };
  };

  const start = ({ goes, kind, target, teams }: DismissalChanged): void => {
    const inFront = front.project;
    if (kind === "project") {
      if (inFront?.key !== target || flow.isOpen || sidecar.failure) return;
      $settings().close();
      show.value = { phase: "leaving", project: inFront };
    } else if (kind !== "agent") places.value = new Set([...places.value, target, ...teams]);
    const leaving = goes.map((key): [string, LeavingAgent] => {
      const name = Org.cardOf(tree.value, key)?.name ?? key;
      return [key, { name, ...filled({ above: Org.aboveOf({ key, leaving: goes, tree: tree.value }) }) }];
    });
    agents.value = new Map([...agents.value, ...leaving]);
  };

  const stop = ({ target, teams, why = "" }: DismissalChanged): void => {
    places.value = new Set([...places.value].filter((slug) => slug !== target && !teams.includes(slug)));
    if (show.value.phase !== "leaving" || !isOf(target)) return;
    next("idle");
    toasts.show(`${capital(why)}.`, "destructive");
  };

  const heard = (change: DismissalChanged): void => (change.state === "started" ? start(change) : stop(change));

  watch(
    () => task.projects,
    (now) => {
      if (show.value.phase === "leaving" && !now.some(({ key }) => isOf(key))) next("gone");
    },
  );

  // A server that restarted halfway removes nothing more, so what it left is there to see.
  const check = async (): Promise<void> => {
    if (show.value.phase !== "leaving") return;
    await task.reloadProjects();
    if (task.projects.some(({ key }) => isOf(key))) next("idle");
  };

  watch([() => sidecar.sessions, project], () => {
    if (project.value) return;
    const nav = $nav();
    const here = nav.here?.kind === "conversation" ? nav.here.key : undefined;
    const gone = here && !sidecar.sessionOf(here) ? agents.value.get(here) : undefined;
    if (!gone) return;
    toasts.show(`${gone.name} is gone.`, "success");
    if (gone.above) nav.go({ kind: "conversation", key: gone.above });
    else $chief().open();
  });

  const rise = (key: string, film: Rise): void => {
    rises.value = new Map([...rises.value, [key, film]]);
  };
  const settle = (key: string): void => {
    rises.value = new Map([...rises.value].filter(([one]) => one !== key));
  };

  return { agents, check, heard, isOf, isShown, next, places, project, rise, rises, settle, show };
});
