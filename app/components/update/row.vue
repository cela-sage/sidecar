<script lang="ts" setup>
import { AgentAvatar, Icon } from "@cela/design";

const update = $update();
const claude = $claude();
const chief = faceOf({ name: ROLE_NAME.EA, role: "EA" });

const sidecar = computed(() => (update.next?.ask ? { ...update.next, ask: update.next.ask } : undefined));
const isShown = computed(() => !!sidecar.value || !!claude.offer);
</script>

<template>
  <Transition name="update">
    <section v-if="isShown" aria-label="What is ready to restart" class="update" data-region="update">
      <Icon class="icon" name="refresh" />
      <AgentAvatar class="face" :size="28" v-bind="chief" />
      <div class="offers">
        <UpdateOffer
          v-if="sidecar"
          :ask="sidecar.ask"
          :is-working="!sidecar.press"
          :name="`Sidecar ${sidecar.version} ${sidecar.state}`"
        >
          <UpdatePress size="sm" />
        </UpdateOffer>
        <UpdateOffer
          v-if="claude.offer"
          :ask="claude.offer.ask"
          :is-working="!claude.offer.label"
          :name="`Claude Code ${claude.state.installed?.version} is ready`"
        >
          <UpdateRestart size="sm" />
        </UpdateOffer>
      </div>
    </section>
  </Transition>
</template>

<style scoped>
.update {
  @apply mx-2 mt-1 mb-2 flex flex-none items-start gap-2.5 rounded-lg bg-surface-raised p-3 text-ink;
  --ink-fill: var(--surface);
}

.icon {
  @apply hidden;
}

.offers {
  @apply flex min-w-0 flex-col gap-4;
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

  .update > :is(.face, .offers) {
    @apply hidden;
  }
}
</style>
