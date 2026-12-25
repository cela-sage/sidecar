<script lang="ts" setup>
const view = $gitView();
</script>

<template>
  <GitView v-if="view.tab === 'git'" />
  <ReviewChanges v-else />
</template>
