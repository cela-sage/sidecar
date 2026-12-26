<script lang="ts" setup>
import { Button, Film } from "@cela/design";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const leaving = $leaving();
const front = $frontProject();
const aside = useTemplateRef<HTMLElement>("aside");
const panel = useTemplateRef<HTMLElement>("panel");
const bar = useTemplateRef<HTMLElement>("bar");
const { film, isStanding } = useProjectLeaving({ aside, panel });
useTrafficLights(() => bar.value ?? undefined);

const project = leaving.project;
const isStill = Motion.isReduced();
const said = `${project?.name} is gone.`;
const stays = project?.folders.length === 1 ? "Your folder stays where it is." : "Your folders stay where they are.";
const canGoOn = computed(() => isStanding.value && leaving.show.phase === "gone");

const goOn = (): void => {
  if (canGoOn.value) leaving.next("closing");
};

useShortcuts({ Enter: goOn }, { layer: Layer.Surface, when: () => canGoOn.value });
</script>

<template>
  <div class="leave" aria-live="polite" :data-still="isStill">
    <div ref="aside" class="aside" aria-hidden="true" />
    <div ref="panel" class="panel" />
    <div ref="bar" class="bar" aria-hidden="true" />
    <component :is="isStill ? 'div' : Film" class="screen" v-bind="isStill ? {} : { make: film }">
      <h1 class="title" data-film="title" :style="{ '--letters': said.length }">{{ said }}</h1>
      <p class="lead" data-film="lead">{{ stays }}</p>
      <div class="go" data-film="go">
        <Button :disabled="!canGoOn" kbd="↵" variant="primary" @click="goOn">
          {{ front.project ? `Open ${front.project.name}` : "New project" }}
        </Button>
      </div>
    </component>
  </div>
</template>

<style scoped>
.leave {
  @apply absolute inset-0 z-31 overflow-hidden;
}

.panel {
  @apply absolute inset-0 bg-surface;
}

/* The real sidebar stays where it is, so its picture stands on ground of its own. */
.aside {
  @apply absolute inset-y-0 left-0 isolate w-0 overflow-hidden bg-canvas;
}

.bar {
  @apply absolute inset-x-0 top-0 h-11;
}

.shell[data-drags="true"] .bar {
  app-region: drag;
}

/* The folders hang over the words, so these stand under the middle. */
.screen {
  @apply absolute inset-0 flex flex-col items-center justify-end pb-[14vh] text-center;
}

.leave[data-still="true"] .screen {
  @apply justify-center pb-0;
}

/* One line, however long the name of the project is. */
.title {
  @apply m-0 ink-text-display-xl leading-none font-medium whitespace-nowrap;
  font-size: min(8.9vw, 14vh, calc(150vw / var(--letters)));
}

.lead {
  @apply mt-6 mb-0 text-xl leading-7 text-ink-secondary;
}

.go {
  @apply mt-7;
}

/* The film draws the title and brings the rest in. */
.leave:not([data-still="true"]) [data-film] {
  @apply opacity-0;
}
</style>
