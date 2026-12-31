<script lang="ts" setup>
import type { Speaker } from "~/utils/channel/cast";

const { at, by, id, title, under } = defineProps<{
  at?: number;
  by: Speaker;
  id: string;
  title: string;
  under?: string;
}>();

const routine = $routine();
const item = useTemplateRef<HTMLElement>("item");
const isOpen = computed(() => routine.opened === id);

const toggle = (): void => {
  routine.opened = isOpen.value ? undefined : id;
};

watch([isOpen, item], () => isOpen.value && item.value?.scrollIntoView({ block: "nearest" }), { flush: "post" });
</script>

<template>
  <article ref="item" class="item" :data-open="isOpen">
    <button class="top plain-button focusable" type="button" :aria-expanded="isOpen" @click="toggle">
      <ChannelFace :size="28" :speaker="by" />
      <span class="words">
        <span class="title">{{ title }}</span>
        <span v-if="under" class="under">{{ under }}</span>
      </span>
      <time v-if="at" class="at">{{ When.clock(at) }}</time>
    </button>
    <Transition name="ink-fold">
      <div v-if="isOpen" class="ink-fold">
        <div class="ink-fold__body">
          <div class="more"><slot /></div>
        </div>
      </div>
    </Transition>
  </article>
</template>

<style scoped>
.item {
  @apply rounded-lg bg-surface-raised transition-colors duration-quick ease-out [--ink-fill:var(--surface)];
}

.item[data-open="false"]:hover {
  @apply bg-line;
}

.top {
  @apply box-border flex min-h-14 w-full items-center gap-3 rounded-lg border-0 bg-transparent px-3.5 py-2 text-left ink-text-body text-ink;
}

.words {
  @apply flex min-w-0 flex-1 flex-col;
}

.title {
  @apply truncate font-medium;
}

.item[data-open="true"] .title {
  @apply text-pretty wrap-anywhere whitespace-normal;
}

.under {
  @apply truncate text-ink-secondary;
}

.at {
  @apply flex-none text-ink-secondary tabular-nums;
}

.more {
  @apply flex flex-col items-start gap-3 pt-1 pr-3.5 pb-3.5 pl-13.5 ink-text-body text-ink;
}
</style>
