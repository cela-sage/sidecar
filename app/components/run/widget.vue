<script lang="ts" setup>
import { Icon, TextField, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
import type { RunConfig, RunGroup } from "~~/shared/types/runs";
import type { DockProject } from "~/stores/dock";

const { project } = defineProps<{ project: DockProject }>();

const runs = $runs();
const door = $door();
const filter = ref("");
const field = useTemplateRef<{ $el: HTMLInputElement }>("field");

watch(field, (now) => now?.$el.focus());

const config = computed(() => runs.pickedOf(project.key));
const tab = computed(() => (config.value ? runs.tabOf(project.key, config.value.id) : undefined));
const isRunning = computed(() => tab.value?.status === "running");
const isFailed = computed(() => tab.value?.status === "failed");

const pickTip = computed(() => {
  if (!config.value) return `Run configurations of ${project.name}`;
  const { name, shown } = config.value;
  return isFailed.value ? `${name} failed · ${shown}` : `${name} · ${shown} · Run configurations of ${project.name}`;
});

const goLabel = computed(() => (config.value ? `${isFailed.value ? "Rerun" : "Run"} ${config.value.name}` : "Run"));

const labelOf = (group: RunGroup): string =>
  group.source === "assistant" ? "Written by the Assistant" : `${group.repo} · ${group.source}`;

const shown = computed(() => {
  const words = filter.value.trim().toLowerCase();
  return runs
    .groupsOf(project.key)
    .map((group) => ({
      ...group,
      configs: group.configs.filter(
        (one) => !words || `${group.repo ?? ""} ${one.name} ${one.shown}`.toLowerCase().includes(words),
      ),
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

const run = (one: RunConfig | undefined = config.value): void => {
  if (one) void runs.start(project.key, one);
};

const stop = (): void => {
  if (tab.value) void runs.stop(tab.value);
};

const opened = (close: () => void, one: RunConfig): void => {
  close();
  run(one);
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
  "Mod+R": { run: () => run(), when: () => isRunning.value && !areBrowserKeysLive() },
  "Mod+F2": { run: stop, when: isRunning },
});
</script>

<template>
  <div class="run" role="group" data-region="run" :aria-label="`Run configurations of ${project.name}`">
    <Popover :estimated-height="420" placement="bottom" width="w-88">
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
            <RunStatusMark dot :status="tab?.status" />
            <span class="name">{{ config?.name ?? "Run" }}</span>
            <Icon class="chevron" name="chevronDown" :size="12" />
          </button>
        </Tooltip>
      </template>

      <template #default="{ close }">
        <div class="menu" role="menu" aria-label="Run configurations" data-region="run-menu">
          <div class="head">
            <Tooltip :label="project.name">
              <span class="title">Run configurations</span>
            </Tooltip>
          </div>
          <TextField
            ref="field"
            v-model="filter"
            aria-label="Filter run configurations"
            autocomplete="off"
            class="filter"
            placeholder="Filter"
            spellcheck="false"
            type="search"
            @keydown.enter.prevent="firstShown(close)"
          />
          <div class="groups">
            <div v-for="group in shown" :key="`${group.repo}:${group.source}`" class="group">
              <p class="eyebrow mono-meta">{{ labelOf(group) }}</p>
              <button
                v-for="one in group.configs"
                :key="one.id"
                class="row plain-button focusable"
                type="button"
                :aria-pressed="one.id === config?.id"
                role="menuitem"
                @click="opened(close, one)"
              >
                <span class="row-name">{{ one.name }}</span>
                <span class="row-command">{{ one.shown }}</span>
              </button>
            </div>
            <p v-if="!shown.length" class="state none">
              {{ filter ? `Nothing in ${project.name} matches ${filter}` : `${project.name} has nothing to run yet` }}
            </p>
          </div>
          <span class="divider" aria-hidden="true" />
          <Tooltip :label="`The Assistant writes one for ${project.name} and adds it here`">
            <button class="row plain-button focusable" type="button" role="menuitem" @click="ask(close)">
              <Icon name="plus" :size="14" />
              Ask the Assistant for one
            </button>
          </Tooltip>
        </div>
      </template>
    </Popover>

    <span class="hairline" aria-hidden="true" />

    <Tooltip v-if="!isRunning" :kbd="config ? '⌃R' : undefined" :label="config ? goLabel : 'Nothing to run yet'">
      <button
        class="go act plain-button focusable"
        :aria-label="goLabel"
        :disabled="!config"
        type="button"
        @click="run()"
      >
        <Icon class="fill-current" name="play" :size="12" />
      </button>
    </Tooltip>
    <template v-else>
      <Tooltip :label="`Restart ${config?.name}`" kbd="⌘R">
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
  </div>
</template>

<style scoped>
.run {
  @apply inline-flex h-8 flex-none items-stretch rounded-full border border-line bg-surface;
}

.pick {
  @apply inline-flex max-w-56 min-w-0 items-center gap-1.75 rounded-l-full pr-2 pl-3 text-ink;
}

.pick[data-open="true"] {
  @apply bg-surface-raised;
}

.name {
  @apply min-w-0 truncate ink-text-caption font-medium;
}

.chevron {
  @apply flex-none text-ink-secondary;
}

.hairline {
  @apply my-1.75 w-px flex-none bg-line;
}

.act {
  @apply inline-flex flex-none items-center justify-center;
}

.go {
  @apply w-8.5 rounded-r-full text-success disabled:opacity-50;
}

.restart {
  @apply w-7.5 text-ink-secondary;
}

.halt {
  @apply w-8 rounded-r-full pr-0.5 text-danger;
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

.title {
  @apply ink-text-caption font-medium;
}

.filter {
  @apply mx-1 my-1;
}

.groups {
  @apply flex max-h-90 flex-col gap-px overflow-y-auto;
}

.group {
  @apply flex flex-col gap-px;
}

.eyebrow {
  @apply m-0 px-2 pt-2 pb-0.75 tracking-widest text-ink-tertiary uppercase;
}

.row {
  @apply flex h-8 w-full items-center gap-2 rounded-md px-2 ink-text-body text-ink hover:bg-surface-raised;
}

.row[aria-pressed="true"] {
  @apply bg-surface-raised;
}

.state {
  @apply m-0 ink-text-body text-ink-secondary;
}

.row-name {
  @apply flex-none ink-text-caption font-medium text-ink;
}

.row-command {
  @apply min-w-0 flex-1 truncate ink-text-meta text-ink-tertiary;
}

.none {
  @apply py-4 text-center;
}

.divider {
  @apply mx-1.5 my-1 h-px bg-line;
}
</style>
