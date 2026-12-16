<script lang="ts" setup>
import { MenuItem, MenuList, MenuSeparator, Tooltip } from "@cela/design";
import type { Project } from "~~/shared/types/workstream/state";

export interface ProjectMenuTarget {
  project: Project;
  domain?: { slug: string; word: string };
}

const flow = $projectFlow();
const chrome = useChrome();
const sc = useSidecar();
const task = $task();
const { isOpen, point, openAt } = useMenuAt();
const target = ref<ProjectMenuTarget>();
const isPickingIcon = ref(false);

const storedIcon = computed(() => {
  const slug = target.value?.domain?.slug;
  return slug ? sc.catalogue.value.find((one) => one.slug === slug)?.task?.icon : undefined;
});

watch(isOpen, (open) => {
  if (!open) isPickingIcon.value = false;
});

const setIcon = async (close: () => void, icon: string): Promise<void> => {
  const domain = target.value?.domain;
  close();
  if (!domain) return;
  await $fetch(`/api/domains/${encodeURIComponent(domain.slug)}/icon`, { body: { icon }, method: "PUT" }).catch(
    (error: unknown) =>
      chrome.toast(
        withNextStep(failLine(error, `${domain.word}'s icon was not changed.`), "Try again from the domain's menu."),
        "destructive",
      ),
  );
  await task.readTasks();
};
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

const openRules = ({ project, domain }: ProjectMenuTarget): void =>
  flow.openRules({ project: project.key, ...(domain ? { domain: domain.word } : {}) });

defineExpose({ openFor });
</script>

<template>
  <Popover v-model:open="isOpen" align="start" :at="point" :offset="0" :width="isPickingIcon ? 'w-60' : 'w-56'">
    <template #default="{ close }">
      <ProjectIconPick
        v-if="isPickingIcon"
        has-back
        :icon="storedIcon"
        @back="isPickingIcon = false"
        @pick="setIcon(close, $event)"
      />
      <MenuList v-else :label="target?.domain ? 'Domain' : 'Project'">
        <template v-if="target?.domain">
          <MenuItem @click="act(close, openRules)">Rules</MenuItem>
          <MenuItem @click="act(close, ({ domain }) => (flow.renamingDomain = domain?.slug))">Rename</MenuItem>
          <MenuItem opens @click="isPickingIcon = true">Change icon</MenuItem>
        </template>
        <template v-else>
          <Tooltip label="The same flow, from its row">
            <MenuItem @click="act(close, ({ project }) => flow.openEdit(project.key))">Edit project</MenuItem>
          </Tooltip>
          <ProjectPickGate>
            <MenuItem :disabled="!canPick" @click="act(close, ({ project }) => flow.addFolders(project))">
              Add a folder
            </MenuItem>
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
