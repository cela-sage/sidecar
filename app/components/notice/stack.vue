<script lang="ts" setup>
import { useWindowSize } from "@vueuse/core";

const MARGIN = 16;
const MORE_GAP = 8;

const stack = $noticeStack();
const win = useWindowSize();

useNoticeZone();

const height = computed(() =>
  stack.isListed ? win.height.value - NoticeGeometry.TOP - MARGIN : stack.layout.height,
);
</script>

<template>
  <div
    class="stack"
    aria-label="Raised to you"
    data-region="notice-stack"
    :data-sight="stack.sight"
    :inert="stack.sight !== 'out'"
    role="region"
  >
    <div class="cards" :data-listed="stack.isListed" :style="{ height: `${height}px` }">
      <TransitionGroup class="track" name="notice" tag="div" :style="{ height: `${stack.layout.height}px` }">
        <NoticeCard
          v-for="(one, at) in stack.shown"
          :key="one.id"
          :card="one"
          :is-apart="stack.isApart"
          :is-front="at === 0"
          :seat="stack.layout.slots[at]!"
        />
      </TransitionGroup>
    </div>
    <div v-if="stack.left && !stack.isListed" class="more" :style="{ top: `${stack.layout.height + MORE_GAP}px` }">
      <button class="pill plain-button focusable" data-tip="Open the rest in a list" type="button" @click="stack.list()">
        {{ stack.left }} more
      </button>
    </div>
  </div>
</template>

<style scoped>
.stack {
  @apply pointer-events-none fixed top-13.5 right-4 z-60 w-95;
  --slide: 0px;
  transform: translateX(var(--slide));
  transition:
    transform var(--duration-moderate) var(--ease-drawer),
    visibility 0s linear;
}

.stack[data-sight="edge"] {
  --slide: 356px;
}

.stack[data-sight="away"] {
  --slide: 396px;
  visibility: hidden;
  transition:
    transform var(--duration-moderate) var(--ease-drawer),
    visibility 0s linear var(--duration-moderate);
}

.cards {
  @apply relative;
  transition: height var(--duration-moderate) var(--ease-drawer);
}

.cards[data-listed="true"] {
  @apply pointer-events-auto overflow-y-auto overscroll-contain pt-4 pb-7;
  scrollbar-width: thin;
  mask-image: linear-gradient(to bottom, black calc(100% - 28px), transparent);
}

.track {
  @apply relative w-full;
}

.more {
  @apply absolute inset-x-0 flex justify-center;
}

.pill {
  @apply pointer-events-auto h-7 rounded-full border-0 bg-raised px-3 typo-caption-strong text-fg shadow-md hover:bg-sunken;
}

@media (prefers-reduced-motion: reduce) {
  .stack {
    transition-property: opacity;
  }

  .stack[data-sight="away"] {
    @apply opacity-0;
  }
}
</style>
