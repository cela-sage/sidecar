<script lang="ts" setup>
import { Button } from "@cela/design";
import { onKeyStroke } from "@vueuse/core";
import { onMounted, shallowRef, useTemplateRef } from "vue";
import type { MoveInShell } from "../../shared/types/move-in";
import { vHug } from "../../app/utils/hug";
import { type Acting, openActing } from "./acting";
import { openStory, type Story } from "./story";

declare global {
  interface Window {
    moveIn: MoveInShell;
  }
}

const REACH = 260;

const back = useTemplateRef<SVGGElement>("back");
const cast = useTemplateRef<SVGGElement>("cast");
const front = useTemplateRef<SVGGElement>("front");
const story = shallowRef<Story>();
let acting: Acting | undefined;

const press = (): void => {
  if (!story.value?.offer.value) return;
  story.value.hush();
  window.moveIn.press();
};

const follow = ({ clientX, clientY }: PointerEvent): void => {
  if (!story.value?.offer.value) return;
  const [right, down] = [clientX - innerWidth / 2, clientY - innerHeight / 2];
  const far = Math.max(REACH, Math.hypot(right, down));
  acting?.look(right / far, down / far);
};

onKeyStroke("Enter", press);
onMounted(async () => {
  if (!back.value || !cast.value || !front.value) return;
  acting = openActing({ back: back.value, cast: cast.value, front: front.value });
  story.value = openStory({ acting, onIn: window.moveIn.said });
  window.moveIn.onScene(story.value.hear);
  story.value.hear(await window.moveIn.scene());
});
</script>

<template>
  <main class="room" @pointermove="follow">
    <div class="head" />
    <svg aria-hidden="true" class="stage">
      <svg overflow="visible" x="50%" y="50%">
        <g ref="back">
          <path
            class="folder-back"
            d="M-128-87a17 17 0 0 1 17-17h60c8 0 12 3 17 8l8 8h138a17 17 0 0 1 17 17v66h-257Z"
          />
        </g>
        <g ref="cast" />
        <g ref="front">
          <rect class="folder-front" height="160" rx="17" width="267" x="-133" y="-49" />
          <path class="folder-mark" d="M8-9-30 68M-8-9 30 68M-42 44h84" />
        </g>
      </svg>
    </svg>
    <TransitionGroup aria-live="polite" class="says" name="say" tag="div">
      <p v-for="line in story?.says.value" :key="line" v-hug class="say">{{ line }}</p>
    </TransitionGroup>
    <Transition name="go">
      <div v-if="story?.offer.value" class="go">
        <Button kbd="↵" size="lg" variant="primary" @click="press">{{ story.offer.value }}</Button>
      </div>
    </Transition>
  </main>
</template>

<style scoped>
.room {
  @apply relative size-full overflow-hidden bg-canvas select-none;
}

.head {
  @apply absolute inset-x-0 top-0 h-(--island-row-h);
  app-region: drag;
}

.stage {
  @apply absolute inset-0 size-full;
}

.folder-back {
  fill: oklch(from var(--agent-sky) calc(l - 0.1) c h);
}

.folder-front {
  fill: var(--agent-sky);
}

.folder-mark {
  @apply fill-none;
  stroke: oklch(from var(--agent-sky) calc(l - 0.14) c h);
  stroke-linecap: round;
  stroke-width: 11px;
}

.says {
  @apply absolute inset-x-0 bottom-[calc(50%+--spacing(24))] flex flex-col items-center gap-1.5;
}

.say {
  @apply say-bubble;
}

.go {
  @apply absolute inset-x-0 top-[calc(50%+--spacing(32))] flex justify-center;
}

.say-enter-active {
  @apply transition-[scale,opacity] duration-arrive ease-out motion-reduce:transition-none;
}

.say-enter-from {
  @apply scale-50 opacity-0;
}

.say-leave-active {
  @apply absolute bottom-0 transition-opacity duration-quick ease-out motion-reduce:transition-none;
}

.say-leave-to {
  @apply opacity-0;
}

.say-move {
  @apply transition-transform duration-slow ease-out motion-reduce:transition-none;
}

.go-enter-active {
  @apply transition-[scale,opacity] duration-arrive ease-out motion-reduce:transition-none;
}

.go-enter-from {
  @apply scale-90 opacity-0;
}

.go-leave-active {
  @apply transition-opacity duration-quick ease-out motion-reduce:transition-none;
}

.go-leave-to {
  @apply opacity-0;
}
</style>
