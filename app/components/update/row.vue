<script lang="ts" setup>
import { AgentAvatar, Icon } from "@cela/design";

const update = $update();
const chief = faceOf({ name: ROLE_NAME.EA, role: "EA" });
</script>

<template>
  <Transition name="update">
    <section v-if="update.next?.ask" aria-label="Sidecar's next version" class="update" data-region="update">
      <Icon class="icon" name="refresh" />
      <AgentAvatar class="face" :size="28" v-bind="chief" />
      <span class="said">
        <span class="name">Sidecar {{ update.next.version }} {{ update.next.state }}</span>
        <span class="ask" :data-works="!update.next.press">{{ update.next.ask }}</span>
      </span>
      <UpdatePress class="press" size="sm" />
    </section>
  </Transition>
</template>

<style scoped>
.update {
  @apply mx-2 mt-1 mb-2 grid flex-none grid-cols-[auto_1fr] items-start gap-x-2.5 gap-y-2 rounded-lg bg-surface-raised p-3 text-ink;
  --ink-fill: var(--surface);
}

.icon {
  @apply hidden;
}

.said {
  @apply flex min-w-0 flex-col gap-0.5;
}

.name {
  @apply ink-text-body text-pretty;
}

.ask {
  @apply ink-text-small text-pretty text-ink-secondary;
}

.ask[data-works="true"] {
  @apply ink-breathe;
}

.press {
  @apply col-start-2 justify-self-start;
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
    @apply mx-auto block;
  }

  .update {
    @apply flex min-h-13 items-center px-0;
  }

  .update > :is(.face, .press, .said) {
    @apply hidden;
  }
}
</style>
