import type { DismissalChanged } from "~~/shared/types/events";
import type { Project } from "~~/shared/types/workstream/state";
import type { Rise } from "~/utils/project";

/** The project that goes: its people leave, then it is gone and the last screen waits for the user, who presses on. */
export type LeavingProject = { phase: "idle" } | { phase: "closing" | "gone" | "leaving"; project: Project };

export interface LeavingAgent {
  /** What the user agreed to remove, which they go with. */
  target: string;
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
  const left = shallowRef(new Set<string>());
  const moved = shallowRef<string>();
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
    }
    const leaving = goes.map((key): [string, LeavingAgent] => [
      key,
      { target, ...filled({ above: Org.aboveOf({ key, leaving: goes, tree: tree.value }) }) },
    ]);
    agents.value = new Map([...agents.value, ...leaving]);
    if (kind !== "project") left.value = new Set([...left.value, target, ...teams, ...goes]);
  };

  const stop = ({ goes, target, teams, why = "" }: DismissalChanged): void => {
    left.value = new Set([...left.value].filter((one) => ![target, ...teams, ...goes].includes(one)));
    if (show.value.phase !== "leaving" || !isOf(target)) return;
    next("idle");
    toasts.show(`${capital(why)}.`, "destructive");
  };

  const done = ({ name, target }: DismissalChanged): void => {
    if (moved.value !== target) return;
    moved.value = undefined;
    toasts.show(`${name} is gone.`, "success");
  };

  const hears: Record<DismissalChanged["state"], (change: DismissalChanged) => void> = {
    started: start,
    stopped: stop,
    done,
  };
  const heard = (change: DismissalChanged): void => hears[change.state](change);

  watch(
    () => task.projects,
    (now) => {
      if (show.value.phase === "leaving" && !now.some(({ key }) => isOf(key))) next("gone");
    },
  );

  // A server that restarted halfway removes nothing more, so what it left is there to see.
  const check = async (): Promise<void> => {
    left.value = new Set();
    if (show.value.phase !== "leaving") return;
    await task.reloadProjects();
    if (task.projects.some(({ key }) => isOf(key))) next("idle");
  };

  watch([() => sidecar.sessions, left, project], () => {
    if (project.value) return;
    const nav = $nav();
    const here = nav.here?.kind === "conversation" ? nav.here.key : undefined;
    const isGone = here && (left.value.has(here) || !sidecar.sessionOf(here));
    const gone = isGone ? agents.value.get(here) : undefined;
    if (!gone) return;
    moved.value = gone.target;
    if (gone.above) nav.go({ kind: "conversation", key: gone.above });
    else $project().lead.open();
  });

  const rise = (key: string, film: Rise): void => {
    rises.value = new Map([...rises.value, [key, film]]);
  };
  const settle = (key: string): void => {
    rises.value = new Map([...rises.value].filter(([one]) => one !== key));
  };

  return { agents, check, heard, isOf, isShown, left, next, project, rise, rises, settle, show };
});
