<script lang="ts" setup>
import { AgentAvatar, IconButton, Tooltip } from "@cela/design";

const { count, isBusy } = defineProps<{ count: number; isBusy: boolean }>();
const picking = defineModel<boolean>("picking", { default: false });
defineEmits<{ close: []; full: [] }>();

const door = $door();

const isEmpty = computed(() => !door.thread.length);
const state = computed(() => {
  if (count) return "needs";
  return isBusy ? "working" : "idle";
});
</script>

<template>
  <header class="head">
    <AgentAvatar :size="24" v-bind="faceOf({ name: 'Chief of Staff', role: 'EA', state })" />
    <Tooltip :label="door.project ? `Keeps ${door.project.name}'s history only` : 'Chief of Staff'">
      <button
        class="pick plain-button focusable"
        data-region="door-pick"
        type="button"
        aria-haspopup="menu"
        :aria-expanded="picking"
        @click="picking = !picking"
      >
        <span class="name">Chief of Staff</span>
        <span v-if="door.project" class="project">{{ door.project.name }}</span>
        <span v-if="count" class="count">{{ count }} {{ count === 1 ? "needs" : "need" }} you</span>
      </button>
    </Tooltip>
    <span class="spacer" />
    <Tooltip v-if="!isEmpty" label="Clear this thread">
      <IconButton icon="trash" label="Clear this thread" size="sm" @click="door.clear()" />
    </Tooltip>
    <Tooltip v-if="door.key" label="Open as a full page">
      <IconButton icon="maximize" label="Open as a full page" size="sm" @click="$emit('full')" />
    </Tooltip>
    <Tooltip kbd="esc" label="Close">
      <IconButton icon="x" label="Close" size="sm" @click="$emit('close')" />
    </Tooltip>
  </header>
</template>

<style scoped>
.head {
  @apply flex h-14 flex-none items-center gap-2.5 pr-3 pl-5;
}

.pick {
  @apply -ml-1 inline-flex h-8 min-w-0 items-baseline gap-2 rounded-full border-0 bg-transparent px-2 text-ink transition-colors duration-quick ease-out hover:bg-surface-raised;
}

.pick[aria-expanded="true"] {
  @apply bg-surface-raised;
}

.name {
  @apply flex-none ink-text-subheading;
}

.project {
  @apply min-w-0 truncate ink-text-subheading text-ink-secondary;
}

.count {
  @apply min-w-0 truncate ink-text-small text-ink-secondary;
}

.spacer {
  @apply flex-1;
}
</style>
