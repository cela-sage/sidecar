<script lang="ts" setup>
import { MenuItem, MenuList, MenuSeparator, Tooltip } from "@cela/design";
import type { Project } from "~~/shared/types/workstream/state";

interface PlaceDomain {
  slug: string;
  word: string;
}

export interface ProjectMenuTarget {
  project: Project;
  domain?: PlaceDomain;
}

const cover = $cover();
const flow = $projectFlow();
const prompt = $prompt();
const chrome = useChrome();
const icons = $projectIcon();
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

const put = async (slug: string, icon: string): Promise<void> => {
  await $fetch(`/api/domains/${encodeURIComponent(slug)}/icon`, { body: { icon }, method: "PUT" });
  await task.readTasks();
};

// The menu closes at once, and the icon it was opened on shows what comes of it.
const change = async (close: () => void, run: (domain: PlaceDomain) => Promise<void>): Promise<void> => {
  const domain = target.value?.domain;
  close();
  if (!domain) return;
  await run(domain).catch((error: unknown) =>
    chrome.toast(
      withNextStep(failLine(error, `${domain.word}'s icon was not changed.`), "Try again from the domain's menu."),
      "destructive",
    ),
  );
};

const drawIcon = (close: () => void, told: string): Promise<void> => {
  const now = storedIcon.value;
  return change(close, ({ slug, word }) =>
    icons.draw({ id: slug, name: word, put: (icon) => put(slug, icon), told, ...(now ? { now } : {}) }),
  );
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
  cover.openRules({ project: project.key, ...(domain ? { domain: domain.word } : {}) });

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
        @draw="drawIcon(close, $event)"
        @pick="change(close, ({ slug }) => put(slug, $event))"
      />
      <MenuList v-else :label="target?.domain ? 'Domain' : 'Project'">
        <template v-if="target?.domain">
          <MenuItem @click="act(close, openRules)">Rules</MenuItem>
          <MenuItem @click="act(close, ({ domain }) => (flow.renamingDomain = domain?.slug))">Rename</MenuItem>
          <MenuItem opens @click="isPickingIcon = true">Change icon</MenuItem>
        </template>
        <template v-else>
          <Tooltip label="Tell Chief of Staff what to change">
            <MenuItem
              @click="
                act(close, ({ project }) => prompt.compose({ project: project.key, said: `Change ${project.name}: ` }))
              "
            >
              Change {{ target?.project.name }}
            </MenuItem>
          </Tooltip>
          <ProjectPickGate>
            <MenuItem :disabled="!canPick" @click="act(close, ({ project }) => flow.addFolders(project))">
              Add a folder
            </MenuItem>
          </ProjectPickGate>
          <MenuSeparator />
          <MenuItem @click="act(close, openRules)">Rules</MenuItem>
        </template>
      </MenuList>
    </template>
  </Popover>
</template>
