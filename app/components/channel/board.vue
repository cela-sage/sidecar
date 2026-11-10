<script lang="ts" setup>
const task = $task();
const channel = $channel();
const boards = $boards();

const team = computed(() => (channel.kind === "team" && task.slug ? boards.all[task.slug] : undefined));
const domain = computed(() => (channel.kind === "domain" && task.slug ? boards.domains[task.slug] : undefined));
</script>

<template>
  <div v-if="team || domain" class="channel-board" data-region="channel-board">
    <ConversationTurnTeam v-if="team" :board="team" is-in-channel :is-running="false" />
    <ConversationTurnDomain v-else-if="domain" :board="domain" />
  </div>
</template>

<style scoped>
.channel-board {
  @apply flex-none px-5 pt-3;
}
</style>
