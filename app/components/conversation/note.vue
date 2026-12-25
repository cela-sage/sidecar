<script lang="ts" setup>
const { spot } = defineProps<{ spot: string }>();

const { remark } = $composer();
</script>

<!-- In the flow under its message, so it moves the chat and covers none of it. -->
<template>
  <ChromeNoteBox v-if="remark.open?.spot === spot" :remarking="remark.open" />
</template>
