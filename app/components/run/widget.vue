<script lang="ts" setup>
import { Chip, IconButton, MenuItem, MenuLabel, MenuList, TextField, Tooltip } from "@cela/design";
import type { RunConfig, RunGroup } from "~~/shared/types/run";

const runs = $runs();
const { prompt } = $composer();
const front = useFrontRun();
const { config, isFailed, isRunning, project, refused, tab } = front;
const filter = ref("");

const pickTip = computed(() => {
  if (!config.value) return `Run configurations of ${project.value.name}`;
  const { name, shown } = config.value;
  if (refused.value) return `${refused.value} ${shown}`;
  return isFailed.value
    ? `${name} failed · ${shown}`
    : `${name} · ${shown} · Run configurations of ${project.value.name}`;
});

const goLabel = computed(() => (config.value ? `${isFailed.value ? "Rerun" : "Run"} ${config.value.name}` : "Run"));

const labelOf = (group: RunGroup): string =>
  group.source === "assistant" ? "Written by Chief of Staff" : `${group.repo} · ${group.source}`;

const shown = computed(() => {
  const words = filter.value.trim().toLowerCase();
  return runs
    .groupsOf(project.value.key)
    .map((group) => ({
      ...group,
      configs: group.configs.filter((one) => !words || `${labelOf(group)} ${one.name}`.toLowerCase().includes(words)),
    }))
    .filter((group) => group.configs.length);
});

const opening = (isOpen: boolean): void => {
  if (isOpen) return;
  filter.value = "";
  void runs.load(project.value.key);
};

const opened = (close: () => void, one: RunConfig): void => {
  close();
  void front.run(one);
};

const firstShown = (close: () => void): void => {
  const one = shown.value[0]?.configs[0];
  if (one) opened(close, one);
};

const ask = (close: () => void): void => {
  close();
  prompt.compose({ project: project.value.key, said: `Add a run configuration to ${project.value.name} that ` });
};
</script>

<template>
  <div class="run" role="group" data-region="run" :aria-label="`Run configurations of ${project.name}`">
    <Tooltip v-if="!isRunning" :kbd="config ? '⌃R' : undefined" :label="config ? goLabel : 'Nothing to run yet'">
      <IconButton :disabled="!config" icon="play" :label="goLabel" size="sm" @click="front.run()" />
    </Tooltip>
    <template v-else>
      <Tooltip :label="`Restart ${config?.name}`" kbd="⌘⇧R">
        <IconButton icon="rotateCcw" label="Restart" size="sm" @click="front.run()" />
      </Tooltip>
      <Tooltip :label="`Stop ${config?.name}`" kbd="⌘F2">
        <IconButton class="halt" icon="stop" label="Stop" size="sm" @click="front.stop()" />
      </Tooltip>
    </template>
    <Popover placement="top" width="w-88">
      <template #trigger="{ open }">
        <Tooltip :label="pickTip">
          <Chip aria-haspopup="menu" :aria-expanded="open" caret class="pick" @click="opening(open)">
            <RunStatusMark dot :status="refused ? 'failed' : tab?.status" />
            <span class="name">{{ config?.name ?? "Run" }}</span>
          </Chip>
        </Tooltip>
      </template>

      <template #default="{ close }">
        <div class="menu" data-region="run-menu">
          <div class="head">
            <Tooltip :label="project.name">
              <span class="ink-label">Run configurations</span>
            </Tooltip>
          </div>
          <TextField
            v-model="filter"
            autofocus
            aria-label="Filter run configurations"
            autocomplete="off"
            class="filter"
            placeholder="Filter"
            spellcheck="false"
            type="search"
            @keydown.enter.prevent="firstShown(close)"
          />
          <MenuList :autofocus="false" label="Run configurations" :rows="9">
            <template v-for="group in shown" :key="`${group.repo}:${group.source}`">
              <MenuLabel>{{ labelOf(group) }}</MenuLabel>
              <MenuItem
                v-for="one in group.configs"
                :key="one.id"
                :current="one.id === config?.id"
                @click="opened(close, one)"
              >
                {{ one.name }}
                <template #end>
                  <span class="command">{{ one.shown }}</span>
                </template>
              </MenuItem>
            </template>
            <p v-if="!shown.length" class="state-list">
              {{
                filter.trim() ? `No configuration matches ${filter.trim()}` : `${project.name} has nothing to run yet`
              }}
            </p>
          </MenuList>
          <MenuList :autofocus="false" label="More">
            <Tooltip :label="`Chief of Staff writes one for ${project.name} and adds it here`">
              <MenuItem icon="plus" @click="ask(close)">Ask Chief of Staff for one</MenuItem>
            </Tooltip>
          </MenuList>
        </div>
      </template>
    </Popover>
  </div>
</template>

<style scoped>
.run {
  @apply inline-flex h-7 flex-none items-stretch rounded-full;
}

.name {
  @apply min-w-0 truncate ink-text-code;
}

.halt {
  @apply text-danger;
}

.pick {
  @apply max-w-56 min-w-0;
}

.menu {
  @apply flex flex-col gap-0.5 p-1;
}

.head {
  @apply flex items-center gap-2 px-2 pt-2 pb-1;
}

.filter {
  @apply mx-1 my-1;
}

/* The command takes the same share as the name beside it, so neither runs into the other. */
.command {
  @apply min-w-0 flex-1 basis-0 truncate text-right ink-text-meta text-ink-tertiary;
}
</style>
