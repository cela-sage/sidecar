<script lang="ts" setup>
defineProps<{ text: string }>();
</script>

<template>
  <kbd class="ink-kbd"><slot /></kbd>
</template>
