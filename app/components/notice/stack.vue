<script lang="ts" setup>
const MORE_GAP = 8;

const stack = $noticeStack();
const notices = $notices();

useNoticeZone();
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
    <div class="cards" :style="{ height: `${stack.layout.height}px` }">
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
    <div v-if="stack.left" class="more" :style="{ top: `${stack.layout.height + MORE_GAP}px` }">
      <button
        class="pill plain-button focusable"
        data-tip="Opens the bell, which lists all of it"
        type="button"
        @click="notices.showBell()"
      >
        See the rest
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
    transform var(--duration-base) var(--ease-in-out),
    visibility 0s linear;
}

.stack[data-sight="edge"] {
  --slide: 356px;
}

.stack[data-sight="away"] {
  --slide: 396px;
  visibility: hidden;
  transition:
    transform var(--duration-base) var(--ease-in-out),
    visibility 0s linear var(--duration-base);
}

.cards {
  @apply relative;
  transition: height var(--duration-base) var(--ease-in-out);
}

.track {
  @apply relative w-full;
}

.more {
  @apply absolute inset-x-0 flex justify-center;
}

.pill {
  @apply pointer-events-auto h-7 rounded-full border-0 bg-surface px-3 ink-text-caption font-medium text-ink shadow-float hover:bg-surface-raised;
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
