<script lang="ts" setup>
import { Tooltip } from "@cela/design";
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
  <ContextMenu ref="menu" :label="target?.domain ? 'Domain' : 'Project'" width="w-48">
    <template #default="{ close }">
      <template v-if="target?.domain">
        <MenuRow @click="act(close, openRules)">Rules</MenuRow>
        <MenuRow @click="act(close, ({ domain }) => (flow.renamingDomain = domain?.slug))">Rename</MenuRow>
        <MenuRow @click="act(close, ({ domain }) => (flow.pickingEmojiFor = domain?.slug))">Change emoji</MenuRow>
      </template>
      <template v-else>
        <Tooltip label="The same flow, from its row">
          <MenuRow @click="act(close, ({ project }) => flow.openEdit(project.key))">Edit project</MenuRow>
        </Tooltip>
        <ProjectPickGate>
          <MenuRow :disabled="!canPick" @click="act(close, addFolder)">Add a folder</MenuRow>
        </ProjectPickGate>
        <Tooltip label="Keeps what it has, offers what it lacks and writes every scope as a draft">
          <MenuRow @click="act(close, ({ project }) => flow.openOnboard(project.key))">Onboard again</MenuRow>
        </Tooltip>
        <span class="rule" aria-hidden="true" />
        <MenuRow @click="act(close, openRules)">Rules</MenuRow>
      </template>
    </template>
  </ContextMenu>
</template>

<style scoped>
.rule {
  @apply mx-1.5 my-1 block h-px bg-line;
}
</style>
