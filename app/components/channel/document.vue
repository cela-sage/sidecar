<script lang="ts" setup>
const { channelName } = defineProps<{ channelName: string }>();

const channel = $channel();
</script>

<template>
  <PaneHead back="Back to the channel" :detail="`# ${channelName}`" title="Document" @back="channel.back()" />
  <div class="document"><WorkstreamFront /></div>
</template>

<style scoped>
.document {
  @apply relative min-h-0 flex-1;
}
</style>
