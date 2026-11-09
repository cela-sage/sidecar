<script lang="ts" setup>
const review = useReview();
const git = $git();

review.listen();
</script>

<template>
  <ReviewGitView v-if="git.tab === 'git'" />
  <ReviewLedger v-else />
</template>
