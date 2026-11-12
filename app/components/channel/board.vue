<script lang="ts" setup>
const task = $task();
const channel = $channel();
const boards = $boards();

const team = computed(() => (channel.kind === "team" && task.slug ? boards.all[task.slug] : undefined));
</script>

<template>
  <div v-if="team" class="channel-board" data-region="channel-board">
    <ConversationTurnTeam :board="team" is-in-channel :is-running="false" />
  </div>
</template>

<style scoped>
.channel-board {
  @apply flex-none px-5 pt-3;
}
</style>
