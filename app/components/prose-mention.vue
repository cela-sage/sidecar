<script lang="ts" setup>
const { word } = defineProps<{ word: string }>();

const cast = inject(ProseKeys.cast, undefined);
const mark = computed(() => cast && ChannelCast.markOf(word, cast.value));
</script>

<template>
  <span v-if="mark" class="mention" :data-tip="mark.tip" :data-tone="mark.tone">
    <template v-if="mark.label">{{ mark.label }}</template>
    <slot v-else />
  </span>
  <template v-else><slot /></template>
</template>

<style scoped>
.mention {
  @apply rounded-sm bg-primary-soft px-0.75 font-semibold text-primary-deep;
}

.mention[data-tone="boss"] {
  @apply bg-error-soft text-error;
}

.mention[data-tone="out"] {
  @apply bg-sunken text-fg;
}

.mention[data-tone="removed"] {
  @apply bg-sunken text-subtle;
}
</style>
