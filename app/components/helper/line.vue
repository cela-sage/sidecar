<script lang="ts" setup>
const { conversation } = defineProps<{ conversation: string }>();

const talk = useTalk({ key: computed(() => conversation) });
</script>

<template>
  <span class="line" role="status">{{ talk.isTyping.value ? talk.line.value : "On it" }}</span>
</template>

<style scoped>
.line {
  @apply ink-breathe truncate;
}
</style>
