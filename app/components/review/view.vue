<script lang="ts" setup>
const review = useReview();
const git = $git();

review.listen();
</script>

<template>
  <GitView v-if="git.tab === 'git'" />
  <ReviewLedger v-else />
</template>
