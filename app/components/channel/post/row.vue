<script lang="ts" setup>
import type { Speaker } from "~/utils/channel/cast";

const { at, isFollowing = false, speaker } = defineProps<{ at: string; isFollowing?: boolean; speaker: Speaker }>();
</script>

<template>
  <article class="post" :data-following="isFollowing">
    <span class="face">
      <ChannelFace v-if="!isFollowing" is-openable look="faded" :size="36" :speaker="speaker" />
    </span>
    <div class="says">
      <ChannelBy v-if="!isFollowing" :at="at" :speaker="speaker" />
      <slot />
    </div>
    <slot name="over" />
  </article>
</template>

<style scoped>
.post {
  @apply relative flex gap-3 rounded-lg;
}

.post[data-following="true"] {
  @apply -mt-3;
}

.face {
  @apply w-9 flex-none pt-0.5;
}

.says {
  @apply flex min-w-0 flex-1 flex-col gap-1;
}

.says > :deep(.text) {
  @apply max-w-170 ink-text-body-lg wrap-anywhere;
}
</style>
