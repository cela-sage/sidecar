<script lang="ts" setup>
const { view } = $git();
</script>

<template>
  <GitView v-if="view.tab === 'git'" />
  <ReviewChanges v-else />
</template>
