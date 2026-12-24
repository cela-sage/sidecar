<script lang="ts" setup>
const { spot } = defineProps<{ spot: string }>();

const prompt = $prompt();
</script>

<!-- In the flow under its message, so it moves the chat and covers none of it. -->
<template>
  <ChromeNoteBox v-if="prompt.remarking?.spot === spot" :remarking="prompt.remarking" />
</template>
