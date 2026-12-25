<script lang="ts" setup>
const git = $git();
</script>

<template>
  <GitView v-if="git.tab === 'git'" />
  <ReviewChanges v-else />
</template>
