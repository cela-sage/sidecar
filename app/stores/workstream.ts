import { useLocalStorage } from "@vueuse/core";
import { isEqual } from "es-toolkit";
import type { ArtifactDetail, ArtifactMeta, ReviewThread } from "~~/shared/types/artifact";
import type { TaskAssigned, TaskDescribed } from "~~/shared/types/desk";
import type { ChannelSummary, Topics } from "~~/shared/types/events";
import type { FileContent } from "~~/shared/types/file";
import type { HistoryEntry, TaskDecided, TaskStands } from "~~/shared/types/workstream/history";
import type { Project, TaskState } from "~~/shared/types/workstream/state";
import { Parts, type Part } from "~~/shared/utils/parts";

export type TaskFace = "document" | "history";
export type Answer = { option: number } | { text: string };

export interface ShowOptions {
  slug: string;
  edit?: boolean;
}

export const $task = defineStore(() => {
  const sc = useSidecar();
  const projects = ref<Project[]>([]);
  const areProjectsLoaded = ref(false);
  const isEditing = ref(false);
  const tuneAsks = ref(0);
  const slug = ref<string>();
  const face = ref<TaskFace>("document");
  const editsNext = ref<string>();
  const describing = ref<string>();
  const entries = ref<HistoryEntry[]>([]);
  const asks = ref<ReviewThread[]>([]);
  const parts = ref<Part[]>([]);
  const stands = ref<TaskStands>();
  const isStanding = ref(false);
  const picked = ref(-1);
  const onlyDecisions = ref(false);
  const hasRail = useLocalStorage("sc:task-rail", true);

  const reloadProjects = async (): Promise<void> => {
    projects.value = await $fetch<Project[]>("/api/projects").catch(() => []);
    areProjectsLoaded.value = true;
  };

  const loadProjects = async (): Promise<void> => {
    if (!projects.value.length) await reloadProjects();
  };

  // The poll brings the same list nearly every time, and assigning it redraws everything that reads the tree.
  const readTasks = async (): Promise<void> => {
    const fresh = await $fetch<ArtifactMeta[]>("/api/artifacts").catch(() => undefined);
    if (fresh && !isEqual(fresh, toRaw(sc.catalogue.value))) sc.catalogue.value = fresh;
  };

  const askTune = (): void => {
    tuneAsks.value += 1;
  };

  const refresh = async (): Promise<void> => {
    const at = slug.value;
    if (!at) return;
    const path = encodeURIComponent(at);
    const [history, detail, source] = await Promise.all([
      $fetch<{ entries: HistoryEntry[] }>(`/api/tasks/${path}/history`).catch(() => ({ entries: [] })),
      $fetch<ArtifactDetail>(`/api/artifacts/${path}`).catch(() => undefined),
      $fetch<FileContent>(`/api/artifacts/${path}/source`).catch(() => undefined),
    ]);
    if (slug.value !== at) return;
    entries.value = history.entries;
    asks.value = (detail?.threads ?? []).filter((thread) => !!thread.ask);
    parts.value = source && "text" in source ? Parts.of(source.text) : [];
  };

  const stand = async (): Promise<void> => {
    const at = slug.value;
    if (!at) return;
    isStanding.value = true;
    const reply = await $fetch<{ stands?: TaskStands }>(`/api/tasks/${encodeURIComponent(at)}/stands`).catch(
      (): { stands?: TaskStands } => ({}),
    );
    if (slug.value !== at) return;
    stands.value = reply.stands;
    isStanding.value = false;
  };

  const open = async (next: string): Promise<void> => {
    if (slug.value !== next) {
      slug.value = next;
      face.value = "document";
      entries.value = [];
      asks.value = [];
      parts.value = [];
      stands.value = undefined;
      picked.value = -1;
      onlyDecisions.value = false;
    }
    await refresh();
  };

  const close = (): void => {
    slug.value = undefined;
    isEditing.value = false;
  };

  const takeEdit = (at: string): boolean => {
    const wanted = editsNext.value === at;
    if (wanted) editsNext.value = undefined;
    return wanted;
  };

  const show = ({ slug: next, edit = false }: ShowOptions): void => {
    if (edit) editsNext.value = next;
    void open(next);
  };

  const decide = async (thread: string, answer: Answer): Promise<TaskDecided> => {
    const at = slug.value ?? "";
    const decided = await $fetch<TaskDecided>(`/api/tasks/${encodeURIComponent(at)}/decide`, {
      method: "POST",
      body: { thread, ...answer },
    });
    await refresh();
    return decided;
  };

  const move = async (at: string, state: TaskState): Promise<void> => {
    await $fetch<TaskAssigned>(`/api/tasks/${encodeURIComponent(at)}`, { method: "PATCH", body: { state } });
    await Promise.all([readTasks(), refresh()]);
  };

  const describe = async (at: string, description: string): Promise<void> => {
    await $fetch<TaskDescribed>(`/api/tasks/${encodeURIComponent(at)}/description`, {
      method: "PUT",
      body: { description },
    });
    await Promise.all([readTasks(), at === slug.value ? refresh() : undefined]);
  };

  return {
    areProjectsLoaded,
    askTune,
    asks,
    close,
    decide,
    describe,
    describing,
    entries,
    face,
    hasRail,
    isEditing,
    isStanding,
    loadProjects,
    reloadProjects,
    move,
    onlyDecisions,
    open,
    parts,
    picked,
    projects,
    readTasks,
    refresh,
    show,
    slug,
    stand,
    stands,
    takeEdit,
    tuneAsks,
  };
});

export const $raised = defineStore(() => {
  const summaries = ref<Record<string, ChannelSummary>>({});
  const isLoaded = ref(false);

  const slugs = computed(() => Object.entries(summaries.value).flatMap(([slug, one]) => (one.raised ? [slug] : [])));

  const load = async (): Promise<void> => {
    const summary = await $fetch<Record<string, ChannelSummary>>("/api/channels").catch(() => undefined);
    if (summary) summaries.value = summary;
    isLoaded.value = true;
  };

  const heard = ({ slug, ...one }: Topics["channel.changed"]): void => {
    summaries.value = { ...summaries.value, [slug]: one };
  };

  return { heard, isLoaded, load, slugs, summaries };
});
