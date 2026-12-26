<script lang="ts" setup>
import { AgentAvatar } from "@cela/design";
import type { Seat } from "~/utils/project";

const { seat } = defineProps<{ seat: Seat }>();

const FACE = 96;

const { creation } = $project();
</script>

<template>
  <div
    class="own"
    :data-place="creation.place"
    :style="{ '--s': seat.size / FACE, '--size': `${seat.size}px`, '--x': `${seat.at[0]}px`, '--y': `${seat.at[1]}px` }"
  >
    <span class="face" :data-film="creation.face.name"><AgentAvatar :size="FACE" v-bind="creation.face" /></span>
    <span class="tag" data-leaves>
      <b class="who">{{ creation.face.name }}</b>
      <span class="what">Project Lead</span>
    </span>
  </div>
</template>

<style scoped>
.own {
  @apply pointer-events-none absolute top-0 left-0 z-1 size-0 translate-x-(--x) translate-y-(--y);
}

.face {
  @apply absolute -top-12 -left-12 grid size-24 scale-(--s) leading-none;
}

.tag {
  @apply absolute top-[calc(var(--size)/2+--spacing(2.5))] left-0 flex w-max -translate-x-1/2 flex-col items-center text-center;
}

.who {
  @apply text-xl leading-7 font-medium tracking-tight whitespace-nowrap text-ink;
}

.what {
  @apply ink-text-body-lg leading-5.5 whitespace-nowrap text-ink-secondary;
}

.own[data-place="coming"] .tag {
  animation: show var(--duration-arrive) var(--ease-out) 720ms backwards;
}

@keyframes show {
  from {
    translate: -50% --spacing(2);
    opacity: 0;
  }
}
</style>
