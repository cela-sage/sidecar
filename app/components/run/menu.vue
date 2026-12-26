<script lang="ts" setup>
import { MenuField, MenuHead, MenuItem, MenuLabel, MenuList, MenuSeparator, Tooltip } from "@cela/design";
import type { RunConfig, RunGroup } from "~~/shared/types/run";

const ROWS = 9;

const emit = defineEmits<{ close: []; shell: [] }>();

const runs = $runs();
const { prompt } = $composer();
const front = useFrontRun();
const { config, project } = front;
const filter = ref("");
const words = computed(() => filter.value.trim().toLowerCase());
const groups = computed(() => runs.groupsOf(project.value.key));
const isLong = computed(() => groups.value.flatMap((group) => group.configs).length > ROWS);

const labelOf = (group: RunGroup): string =>
  group.source === "assistant" ? "Written by Chief of Staff" : `${group.repo} · ${group.source}`;

const shown = computed(() =>
  groups.value
    .map((group) => ({
      ...group,
      configs: group.configs.filter((one) => `${labelOf(group)} ${one.name}`.toLowerCase().includes(words.value)),
    }))
    .filter((group) => group.configs.length),
);

const run = (one: RunConfig): void => {
  emit("close");
  void front.run(one);
};

const runFirst = (): void => {
  const one = shown.value[0]?.configs[0];
  if (!words.value) emit("shell");
  else if (one) run(one);
};

const ask = (): void => {
  emit("close");
  prompt.compose({ project: project.value.key, said: `Add a run configuration to ${project.value.name} that ` });
};
</script>

<template>
  <div data-region="run-menu">
    <MenuList label="New" :rows="ROWS">
      <MenuHead v-if="isLong">
        <MenuField
          v-model="filter"
          label="Find something to run"
          placeholder="Find something to run"
          @enter="runFirst"
        />
      </MenuHead>
      <MenuItem v-if="!words" icon="terminal" kbd="⌘T" @click="emit('shell')">New terminal</MenuItem>
      <template v-for="group in shown" :key="`${group.repo}:${group.source}`">
        <MenuLabel>{{ labelOf(group) }}</MenuLabel>
        <MenuItem v-for="one in group.configs" :key="one.id" :current="one.id === config?.id" @click="run(one)">
          {{ one.name }}
          <template #end>
            <span class="command">{{ one.shown }}</span>
          </template>
        </MenuItem>
      </template>
      <p v-if="words && !shown.length" class="state-list">Nothing to run matches {{ filter.trim() }}</p>
      <template v-if="project.project && !words">
        <MenuSeparator />
        <Tooltip :label="`Chief of Staff writes one for ${project.name} and adds it here`">
          <MenuItem icon="plus" @click="ask">Ask Chief of Staff for something to run</MenuItem>
        </Tooltip>
      </template>
    </MenuList>
  </div>
</template>

<style scoped>
/* The command takes the same share as the name beside it, so neither runs into the other. */
.command {
  @apply min-w-0 flex-1 basis-0 truncate text-right ink-text-meta text-ink-tertiary;
}
</style>
