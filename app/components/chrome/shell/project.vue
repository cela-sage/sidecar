<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import { onClickOutside } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const { at } = defineProps<{ at: DOMRect }>();
const emit = defineEmits<{ close: [] }>();

const task = $task();
const ticket = $ticket();
const nav = $nav();
const flow = $projectFlow();
const bar = $frontProject();
const list = useTemplateRef<HTMLElement>("list");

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

.ink-menu__item[aria-checked="true"] {
  @apply bg-line;
}
</style>
