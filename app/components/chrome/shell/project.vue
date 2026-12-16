<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import { onClickOutside } from "@vueuse/core";
import type { Project } from "~~/shared/types/task";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const { at } = defineProps<{ at: DOMRect }>();
const emit = defineEmits<{ close: [] }>();

const task = $task();
const ticket = $ticket();
const nav = $nav();
const flow = $projectFlow();
const bar = $frontProject();
const list = useTemplateRef<HTMLElement>("list");
const canPick = ShellPicks.canPick();

const letterOf = (name: string): string => name.charAt(0).toUpperCase();

const choose = (key: string): void => {
  emit("close");
  bar.pick(key);
  if (ticket.project) nav.go({ kind: "board", project: key });
};

const openNew = (): void => {
  emit("close");
  flow.openNew();
};

const act = (run: (project: Project) => unknown): void => {
  const open = bar.project;
  emit("close");
  if (open) void run(open);
};

useShortcuts({}, { dismiss: () => emit("close"), layer: Layer.Overlay });
// The chip toggles the menu itself, so its own press must not count as outside.
onClickOutside(list, () => emit("close"), { ignore: ['.ink-titlebar .ink-chip[aria-haspopup="menu"]'] });
</script>

<template>
  <Teleport to="body">
    <div
      ref="list"
      class="ink-menu__list menu"
      role="menu"
      aria-label="Projects"
      :style="{ left: `${at.left}px`, top: `${at.bottom + 4}px` }"
    >
      <button
        v-for="one in task.projects"
        :key="one.key"
        class="ink-menu__item"
        role="menuitemradio"
        type="button"
        :aria-checked="one.key === bar.project?.key"
        @click="choose(one.key)"
      >
        <ProjectFace :icon="one.icon" :image="one.image" :letter="letterOf(one.name)" size="sm" />
        <span class="name">{{ one.name }}</span>
      </button>
      <template v-if="bar.project">
        <hr class="ink-menu__sep" />
        <div class="heading" role="presentation">{{ bar.project.name }}</div>
        <button class="ink-menu__item" role="menuitem" type="button" @click="act((one) => flow.openEdit(one.key))">
          Edit project
        </button>
        <ProjectPickGate>
          <button
            class="ink-menu__item"
            role="menuitem"
            type="button"
            :disabled="!canPick"
            @click="act((one) => flow.addFolders(one))"
          >
            Add a folder
          </button>
        </ProjectPickGate>
        <Tooltip label="Keeps what it has, offers what it lacks and writes every scope as a draft" side="bottom">
          <button class="ink-menu__item" role="menuitem" type="button" @click="act((one) => flow.openOnboard(one.key))">
            Onboard again
          </button>
        </Tooltip>
      </template>
      <hr class="ink-menu__sep" />
      <Tooltip label="Folders in, an organisation out" side="bottom">
        <button class="ink-menu__item" role="menuitem" type="button" @click="openNew">New project</button>
      </Tooltip>
    </div>
  </Teleport>
</template>

<style scoped>
.menu {
  @apply fixed z-50;
}

.name {
  @apply min-w-0 flex-1 truncate;
}

.heading {
  @apply truncate px-2 pt-1 pb-1 ink-text-caption text-ink-tertiary;
}

.ink-menu__item[aria-checked="true"] {
  @apply bg-line;
}
</style>
