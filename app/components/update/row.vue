<script lang="ts" setup>
import { Icon } from "@cela/design";

const update = $update();
const share = computed(() => update.next?.share);
</script>

<template>
  <Transition name="update">
    <section v-if="update.next" aria-label="Sidecar's next version" class="update" data-region="update">
      <span
        v-if="typeof share === 'number'"
        aria-label="Downloaded"
        :aria-valuenow="Math.round(share * 100)"
        class="share"
        role="progressbar"
        :style="{ '--share': share }"
      />
      <Icon class="icon" name="download" />
      <span class="said">
        <span class="name">Sidecar {{ update.next.version }}</span>
        <span class="line" :data-works="!update.next.press">{{ update.next.line }}</span>
      </span>
      <UpdatePress size="sm" />
    </section>
  </Transition>
</template>

<style scoped>
.update {
  @apply relative mx-2 mt-1 mb-2 flex min-h-13 flex-none items-center gap-2 overflow-hidden rounded-lg bg-surface-raised py-2 pr-2 pl-3 text-ink;
  --ink-fill: var(--surface);
}

.share {
  @apply absolute inset-0 origin-left bg-line-strong/25 transition-transform duration-base ease-out motion-reduce:transition-none;
  transform: scaleX(var(--share));
}

.icon {
  @apply hidden;
}

.said {
  @apply relative flex min-w-0 flex-1 flex-col;
}

.name {
  @apply truncate ink-text-body;
}

.line {
  @apply ink-text-small text-pretty text-ink-secondary tabular-nums;
}

.line[data-works="true"] {
  @apply ink-breathe;
}

.update > :deep(.ink-btn) {
  @apply relative flex-none;
}

.update-enter-active,
.update-leave-active {
  @apply transition-[opacity,translate] duration-base ease-out motion-reduce:transition-none;
}

.update-enter-from,
.update-leave-to {
  @apply translate-y-2 opacity-0;
}

/* The folded sidebar opens under the pointer, so there the mark alone says that something waits. */
@container side (max-width: 9rem) {
  .icon {
    @apply relative mx-auto block;
  }

  .update {
    @apply px-0;
  }

  .update > :is(.said, :deep(.ink-btn)) {
    @apply hidden;
  }
}
</style>
