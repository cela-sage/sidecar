import { Space } from "@cela/design";
import { useWindowSize } from "@vueuse/core";
import type { RuleAddress } from "~~/lib/rule/store";
import type { Project } from "~~/shared/types/workstream/state";
import type { FlowStep } from "~/utils/project";

export type FlowPlace = { view: "closed" } | { view: "new"; step: FlowStep } | { view: "rules"; address: RuleAddress };

/** The last screen waits for the window it opens into, then plays the opening over it. */
export type OpeningPhase = "idle" | "landing" | "opening";

const NARROW_PX = 1100;

// A film or the chart itself carries these two changes, so the page has nothing to move.
const CARRIED = new Set(["reading domains", "domains teams", "teams domains"]);

// Onboarding covers the whole window until the first project opens, and the tree too where there is no room beside it.
export const $projectFlow = defineStore(() => {
  const task = $task();
  const np = $newProject();
  const chrome = useChrome();
  const { width } = useWindowSize();
  const place = ref<FlowPlace>({ view: "closed" });
  const isRead = ref(false);
  const isFirst = ref(false);
  const isFirstSeen = ref(false);
  const phase = ref<OpeningPhase>("idle");
  const renamingDomain = ref<string>();
  const isCheckout = ref(false);
  const isDropRefused = ref(false);
  const visited = ref(new Set<FlowStep>());
  const isStill = ref(false);

  const updateHint = computed(() => (isCheckout.value ? "Run pnpm app:install." : undefined));
  const staleTip = (what: string): string =>
    [`${ShellPicks.staleFor(what)}.`, updateHint.value].filter(Boolean).join(" ");

  const readInstall = async (): Promise<void> => {
    const install = await $fetch<{ isCheckout: boolean }>("/api/projects/install").catch(() => undefined);
    if (install) isCheckout.value = install.isCheckout;
  };
  if (!ShellPicks.canPick()) void readInstall();

  const isNarrow = computed(() => width.value < NARROW_PX);
  const isOpen = computed(() => place.value.view !== "closed");
  const coversTree = computed(() => isFirst.value || (place.value.view === "new" && isNarrow.value));
  const coversBar = computed(() => isFirst.value && phase.value !== "opening");
  const step = computed(() => (place.value.view === "new" ? place.value.step : undefined));

  // A step seen before is simply there, so nothing on it plays twice.
  const show = (next: FlowStep): void => {
    if (next === "reading") visited.value = new Set(["folders"]);
    isStill.value = visited.value.has(next);
    visited.value.add(next);
    np.draft.step = next;
    place.value = { step: next, view: "new" };
  };

  const goTo = async (next: FlowStep): Promise<void> => {
    if (step.value === next) return;
    if (CARRIED.has(`${step.value} ${next}`)) return show(next);
    await Space.move(() => show(next));
  };

  // Nothing is made by the draft of a project, so one left at Create goes back to the step before it.
  const stepLeft = (): FlowStep => {
    const { domains, isAwaiting, step: left } = np.draft;
    if (isAwaiting) return "reading";
    if (!domains.length || left === "reading") return "folders";
    return left === "create" ? "name" : left;
  };

  const openNew = (): void => show(stepLeft());
  const openRules = (address: RuleAddress): void => {
    place.value = { address, view: "rules" };
  };
  const close = (): void => {
    place.value = { view: "closed" };
  };
  const forget = (): void => {
    visited.value = new Set();
    close();
  };

  const saveProject = async ({ key, folder: _, ...rest }: Project): Promise<void> => {
    await $fetch(`/api/projects/${encodeURIComponent(key)}`, { body: rest, method: "PUT" });
    await task.reloadProjects();
  };

  const addFolders = async (project: Project): Promise<void> => {
    const picked = await ShellPicks.folders();
    if (!picked.length) return;
    await saveProject({ ...project, folders: [...project.folders, ...picked] }).catch((error: unknown) =>
      chrome.toast(
        withNextStep(
          failLine(error, `The folder was not added to ${project.name}.`),
          "Try again from the project's menu.",
        ),
        "destructive",
      ),
    );
  };

  return {
    addFolders,
    close,
    coversBar,
    coversTree,
    forget,
    goTo,
    isDropRefused,
    isFirst,
    isFirstSeen,
    isNarrow,
    isOpen,
    isRead,
    isStill,
    openNew,
    openRules,
    phase,
    place,
    renamingDomain,
    saveProject,
    staleTip,
    step,
    updateHint,
  };
});
