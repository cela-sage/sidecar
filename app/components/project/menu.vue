<script lang="ts" setup>
import { BookText, FolderPlus, Pencil, RefreshCw, SmilePlus } from "@lucide/vue";
import type { Project } from "~~/shared/types/task";

export interface ProjectMenuTarget {
  project: Project;
  domain?: { slug: string; word: string };
}

const flow = $projectFlow();
const chrome = useChrome();
const menu = useTemplateRef<{ openAt: (x: number, y: number) => void }>("menu");
const target = ref<ProjectMenuTarget>();
const canPick = ShellPicks.canPick();

const openFor = (event: MouseEvent, next: ProjectMenuTarget): void => {
  target.value = next;
  menu.value?.openAt(event.clientX, event.clientY);
};

const act = (close: () => void, run: (place: ProjectMenuTarget) => unknown): void => {
  const place = target.value;
  close();
  if (place) void run(place);
};

const addFolder = async ({ project }: ProjectMenuTarget): Promise<void> => {
  const picked = await ShellPicks.folders();
  if (!picked.length) return;
  await flow
    .saveProject({ ...project, folders: [...project.folders, ...picked] })
    .catch((error: unknown) => chrome.toast(failReason(error) ?? "The folder was not added", "destructive"));
};

const openRules = ({ project, domain }: ProjectMenuTarget): void =>
  flow.openRules({ project: project.key, ...(domain ? { domain: domain.word } : {}) });

defineExpose({ openFor });
</script>

<template>
  <UiContextMenu ref="menu" :label="target?.domain ? 'Domain' : 'Project'" width="w-48">
    <template #default="{ close }">
      <template v-if="target?.domain">
        <UiMenuItem :icon="BookText" @click="act(close, openRules)">Rules</UiMenuItem>
        <UiMenuItem :icon="Pencil" @click="act(close, ({ domain }) => (flow.renamingDomain = domain?.slug))"
          >Rename</UiMenuItem
        >
        <UiMenuItem :icon="SmilePlus" @click="act(close, ({ domain }) => (flow.pickingEmojiFor = domain?.slug))"
          >Change emoji</UiMenuItem
        >
      </template>
      <template v-else>
        <UiMenuItem
          data-tip="The same flow, from its row"
          :icon="Pencil"
          @click="act(close, ({ project }) => flow.openEdit(project.key))"
          >Edit project</UiMenuItem
        >
        <ProjectPickGate>
          <UiMenuItem :disabled="!canPick" :icon="FolderPlus" @click="act(close, addFolder)">Add a folder</UiMenuItem>
        </ProjectPickGate>
        <UiMenuItem
          data-tip="Keeps what it has, offers what it lacks and writes every scope as a draft"
          :icon="RefreshCw"
          @click="act(close, ({ project }) => flow.openOnboard(project.key))"
          >Onboard again</UiMenuItem
        >
        <span class="rule" aria-hidden="true" />
        <UiMenuItem :icon="BookText" @click="act(close, openRules)">Rules</UiMenuItem>
      </template>
    </template>
  </UiContextMenu>
</template>

<style scoped>
.rule {
  @apply mx-1.5 my-1 block h-px bg-border;
}
</style>
