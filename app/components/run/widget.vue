<script lang="ts" setup>
import { Icon, MenuItem, MenuLabel, MenuList, TextField, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
import type { RunConfig, RunGroup } from "~~/shared/types/runs";
import type { DockProject } from "~/stores/dock";

const { project } = defineProps<{ project: DockProject }>();

const runs = $runs();
const door = $door();
const filter = ref("");

const config = computed(() => runs.pickedOf(project.key));
const tab = computed(() => (config.value ? runs.tabOf(project.key, config.value.id) : undefined));
const isRunning = computed(() => tab.value?.status === "running");
const refused = ref<string>();
const isFailed = computed(() => !!refused.value || tab.value?.status === "failed");

const pickTip = computed(() => {
  if (!config.value) return `Run configurations of ${project.name}`;
  const { name, shown } = config.value;
  if (refused.value) return `${refused.value} ${shown}`;
  return isFailed.value ? `${name} failed · ${shown}` : `${name} · ${shown} · Run configurations of ${project.name}`;
});

const goLabel = computed(() => (config.value ? `${isFailed.value ? "Rerun" : "Run"} ${config.value.name}` : "Run"));

const labelOf = (group: RunGroup): string =>
  group.source === "assistant" ? "Written by the Chief of Staff" : `${group.repo} · ${group.source}`;

const shown = computed(() => {
  const words = filter.value.trim().toLowerCase();
  return runs
    .groupsOf(project.key)
    .map((group) => ({
      ...group,
      configs: group.configs.filter((one) => !words || `${labelOf(group)} ${one.name}`.toLowerCase().includes(words)),
    }))
    .filter((group) => group.configs.length);
});

watch(
  () => project.key,
  (key) => void runs.load(key),
  { immediate: true },
);

const opening = (isOpen: boolean): void => {
  if (isOpen) return;
  filter.value = "";
  void runs.load(project.key);
};

const run = async (one: RunConfig | undefined = config.value): Promise<void> => {
  if (!one) return;
  refused.value = undefined;
  refused.value = await runs.start(project.key, one);
};

const stop = async (): Promise<void> => {
  if (!tab.value) return;
  refused.value = undefined;
  refused.value = await runs.stop(tab.value);
};

const opened = (close: () => void, one: RunConfig): void => {
  close();
  void run(one);
};

const firstShown = (close: () => void): void => {
  const one = shown.value[0]?.configs[0];
  if (one) opened(close, one);
};

const ask = (close: () => void): void => {
  close();
  door.compose(`Add a run configuration to ${project.name} that `);
};

// ⌃R stays the shell's history search inside the terminal.
const isInTerminal = (): boolean => !!document.activeElement?.closest(".xterm");

useShortcuts({
  "Ctrl+R": {
    run: () => run(),
    when: () => !!config.value && !isRunning.value && !isInTerminal() && !areBrowserKeysLive(),
  },
  "Mod+Shift+R": { run: () => run(), when: isRunning },
  "Mod+F2": { run: stop, when: isRunning },
});
</script>

<template>
  <div class="run" role="group" data-region="run" :aria-label="`Run configurations of ${project.name}`">
    <Tooltip v-if="!isRunning" :kbd="config ? '⌃R' : undefined" :label="config ? goLabel : 'Nothing to run yet'">
      <button
        class="go act plain-button focusable"
        :aria-label="goLabel"
        :disabled="!config"
        type="button"
        @click="run()"
      >
        <Icon class="fill-current" name="play" :size="14" />
      </button>
    </Tooltip>
    <template v-else>
      <Tooltip :label="`Restart ${config?.name}`" kbd="⌘⇧R">
        <button class="restart act plain-button focusable" aria-label="Restart" type="button" @click="run()">
          <Icon name="rotateCcw" :size="12" />
        </button>
      </Tooltip>
      <Tooltip :label="`Stop ${config?.name}`" kbd="⌘F2">
        <button class="halt act plain-button focusable" aria-label="Stop" type="button" @click="stop">
          <Icon class="fill-current" name="stop" :size="12" />
        </button>
      </Tooltip>
    </template>
    <Popover placement="bottom" width="w-88">
      <template #trigger="{ open }">
        <Tooltip :label="pickTip">
          <button
            class="pick plain-button focusable"
            type="button"
            aria-haspopup="menu"
            :aria-expanded="open"
            :data-open="open"
            @click="opening(open)"
          >
            <RunStatusMark dot :status="refused ? 'failed' : tab?.status" />
            <span class="name">{{ config?.name ?? "Run" }}</span>
            <Icon class="chevron" name="chevronDown" :size="14" />
          </button>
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
            <Tooltip :label="`The Chief of Staff writes one for ${project.name} and adds it here`">
              <MenuItem icon="plus" @click="ask(close)">Ask the Chief of Staff for one</MenuItem>
            </Tooltip>
          </MenuList>
        </div>
      </template>
    </Popover>
  </div>
</template>

<style scoped>
.run {
  @apply inline-flex h-7 flex-none items-stretch rounded-full bg-surface;
}

.pick {
  @apply inline-flex max-w-56 min-w-0 items-center gap-1.5 rounded-r-full pr-2.5 pl-1 text-ink;
}

.pick[data-open="true"] {
  @apply bg-surface-raised;
}

.name {
  @apply min-w-0 truncate ink-text-code;
}

.chevron {
  @apply flex-none text-ink-secondary;
}

.act {
  @apply inline-flex flex-none items-center justify-center;
}

.go {
  @apply w-7.5 rounded-l-full pl-1 text-ink-secondary disabled:opacity-50;
}

.restart {
  @apply w-7.5 rounded-l-full pl-1 text-ink-secondary;
}

.halt {
  @apply w-6.5 text-danger;
}

@media (hover: hover) and (pointer: fine) {
  .pick:hover,
  .act:enabled:hover {
    @apply bg-surface-raised;
  }

  .restart:hover {
    @apply text-ink;
  }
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
