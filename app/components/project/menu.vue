<script lang="ts" setup>
import { MenuBack, MenuField, MenuItem, MenuList, MenuSeparator, Tooltip } from "@cela/design";
import type { Project } from "~~/shared/types/task";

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
const query = ref("");

const domainMeta = computed(() => {
  const slug = target.value?.domain?.slug;
  return slug ? sc.catalogue.value.find((one) => one.slug === slug) : undefined;
});
const storedIcon = computed(() => domainMeta.value?.task?.icon);
const icons = computed(() => {
  const words = query.value.trim().toLowerCase();
  return NameIcon.names()
    .map((name) => {
      const words = name.replace(/([A-Z0-9])/g, " $1").toLowerCase();
      return { name, words, label: words.charAt(0).toUpperCase() + words.slice(1) };
    })
    .filter((one) => !words || one.words.includes(words));
});

watch(isOpen, (open) => {
  if (open) return;
  isPickingIcon.value = false;
  query.value = "";
});

const setIcon = async (close: () => void, icon: string): Promise<void> => {
  const slug = target.value?.domain?.slug;
  close();
  if (!slug) return;
  await $fetch(`/api/domains/${encodeURIComponent(slug)}/icon`, { body: { icon }, method: "PUT" }).catch(
    (error: unknown) => chrome.toast(failReason(error) ?? "The icon was not changed", "destructive"),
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
  <Popover v-model:open="isOpen" align="start" :at="point" :offset="0" :width="isPickingIcon ? 'w-60' : 'w-56'">
    <template #default="{ close }">
      <MenuList v-if="isPickingIcon" label="Icon" :rows="9">
        <MenuBack @back="isPickingIcon = false">
          <MenuField
            v-model="query"
            label="Filter icons"
            placeholder="Filter icons"
            @enter="icons[0] && setIcon(close, icons[0].name)"
          />
        </MenuBack>
        <MenuItem v-if="!query.trim()" :checked="!storedIcon" radio @click="setIcon(close, '')">From its name</MenuItem>
        <MenuItem
          v-for="one in icons"
          :key="one.name"
          :checked="storedIcon === one.name"
          :icon="one.name"
          radio
          @click="setIcon(close, one.name)"
        >
          {{ one.label }}
        </MenuItem>
        <p v-if="!icons.length" class="state-list">No icon matches {{ query.trim() }}</p>
      </MenuList>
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
