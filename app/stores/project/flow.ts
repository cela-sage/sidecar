import { Space } from "@cela/design";
import { useWindowSize } from "@vueuse/core";
import type { Project } from "~~/shared/types/workstream/state";
import type { DraftStep, FlowStep } from "~/utils/project";

export type FlowPlace = { view: "closed" } | { view: "new"; step: DraftStep };

/** The last screen waits for the window it opens into, then plays the opening over it. */
export type OpeningPhase = "idle" | "landing" | "opening";

/** What the ink is drawing over the stage. */
export type StageFilm = "create" | "domains" | "lead" | "name" | "reading" | "teams";

const NARROW_PX = 1100;
const BEFORE: Partial<Record<FlowStep, DraftStep>> = {
  chart: "folders",
  name: "voices",
  reading: "folders",
  running: "name",
  voices: "chart",
};

// Onboarding covers the whole window until the first project opens, and the tree too where there is no room beside it.
export const $projectFlow = defineStore(() => {
  const task = $task();
  const np = $newProject();
  const setup = $setup();
  const toasts = $toasts();
  const { width } = useWindowSize();
  const place = ref<FlowPlace>({ view: "closed" });
  const isRead = ref(false);
  const isFirst = ref(false);
  const isFirstSeen = ref(false);
  const phase = ref<OpeningPhase>("idle");
  const renamingDomain = ref<string>();
  const { data: isCheckout } = useApi(() => (ShellPicks.canPick() ? undefined : api.project.isCheckout()), {
    default: () => false,
  });
  const { run: sendProject } = useAction(api.project.save);
  const isDropRefused = ref(false);
  const filming = ref<StageFilm>();
  const isDone = ref(false);

  const updateHint = computed(() => (isCheckout.value ? "Run pnpm app:install." : undefined));
  const staleTip = (what: string): string =>
    [`${ShellPicks.staleFor(what)}.`, updateHint.value].filter(Boolean).join(" ");

  const isNarrow = computed(() => width.value < NARROW_PX);
  const isOpen = computed(() => place.value.view !== "closed");
  const coversTree = computed(() => isFirst.value || (place.value.view === "new" && isNarrow.value));
  const covers = computed(() => (isOpen.value || isFirst.value) && phase.value === "idle");
  const coversBar = computed(() => isFirst.value && phase.value !== "opening");
  const step = computed((): FlowStep | undefined => {
    if (place.value.view === "closed") return undefined;
    return place.value.step === "folders" && setup.isNeeded ? "setup" : place.value.step;
  });

  const show = (next: DraftStep): void => {
    np.draft.step = next;
    place.value = { step: next, view: "new" };
  };

  /** Goes to a step. Everyone on the stage walks there, so only the way in from outside is the page's to move. */
  const goTo = async (next: DraftStep): Promise<void> => {
    if (step.value === next) return;
    if (step.value) return show(next);
    await Space.move(() => show(next));
  };

  // Nothing is made by the draft of a project, so one left while it starts goes back to the step before that.
  const stepLeft = (): DraftStep => {
    const { domains, isAwaiting, step: left } = np.draft;
    if (isAwaiting) return "reading";
    if (!domains.length || left === "reading") return "folders";
    return left === "running" ? "name" : left;
  };

  const openNew = (): void => show(stepLeft());
  const close = (): void => {
    place.value = { view: "closed" };
  };
  /** The project runs, so the stage opens into its window. */
  const finish = (): void => {
    isDone.value = true;
  };
  const forget = (): void => {
    isDone.value = false;
    close();
  };

  /** One step back, and out to where it was opened from on the first. */
  const goBack = async (): Promise<void> => {
    const before = step.value && BEFORE[step.value];
    if (before) return goTo(before);
    await Space.move(close);
  };

  const saveProject = async ({ key, folder: _, ...rest }: Project): Promise<void> => {
    await sendProject(key, rest);
    await task.reloadProjects();
  };

  const addFolders = async (project: Project): Promise<void> => {
    const picked = await ShellPicks.folders();
    if (!picked.length) return;
    await saveProject({ ...project, folders: [...project.folders, ...picked] }).catch((error: unknown) =>
      toasts.show(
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
    covers,
    coversBar,
    coversTree,
    filming,
    finish,
    forget,
    goBack,
    goTo,
    isDone,
    isDropRefused,
    isFirst,
    isFirstSeen,
    isNarrow,
    isOpen,
    isRead,
    openNew,
    phase,
    place,
    renamingDomain,
    saveProject,
    staleTip,
    step,
    updateHint,
  };
});
