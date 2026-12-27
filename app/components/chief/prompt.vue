<script lang="ts" setup>
const chief = $chief();
</script>

<template>
  <ChiefThread :is-shown="chief.isHearing"><ConversationPrompt is-chiefs is-quiet /></ChiefThread>
</template>
