<script lang="ts" setup>
import { MenuItem, MenuList, MenuSeparator, Tooltip } from "@cela/design";
import type { Project } from "~~/shared/types/task";

export interface ProjectMenuTarget {
  project: Project;
  domain?: { slug: string; word: string };
}

const flow = $projectFlow();
const chrome = useChrome();
const { isOpen, point, openAt } = useMenuAt();
const target = ref<ProjectMenuTarget>();
const canPick = ShellPicks.canPick();

const openFor = (event: MouseEvent, next: ProjectMenuTarget): void => {
  target.value = next;
  openAt(event.clientX, event.clientY);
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
  <Popover v-model:open="isOpen" align="start" :at="point" :offset="0" width="w-48">
    <template #default="{ close }">
      <MenuList :label="target?.domain ? 'Domain' : 'Project'">
        <template v-if="target?.domain">
          <MenuItem @click="act(close, openRules)">Rules</MenuItem>
          <MenuItem @click="act(close, ({ domain }) => (flow.renamingDomain = domain?.slug))">Rename</MenuItem>
          <MenuItem @click="act(close, ({ domain }) => (flow.pickingEmojiFor = domain?.slug))">Change emoji</MenuItem>
        </template>
        <template v-else>
          <Tooltip label="The same flow, from its row">
            <MenuItem @click="act(close, ({ project }) => flow.openEdit(project.key))">Edit project</MenuItem>
          </Tooltip>
          <ProjectPickGate>
            <MenuItem :disabled="!canPick" @click="act(close, addFolder)">Add a folder</MenuItem>
          </ProjectPickGate>
          <Tooltip label="Keeps what it has, offers what it lacks and writes every scope as a draft">
            <MenuItem @click="act(close, ({ project }) => flow.openOnboard(project.key))">Onboard again</MenuItem>
          </Tooltip>
          <MenuSeparator />
          <MenuItem @click="act(close, openRules)">Rules</MenuItem>
        </template>
      </MenuList>
    </template>
  </Popover>
</template>
