<script lang="ts" setup>
import { ChannelHeader, IconButton, Tooltip } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";

const sc = useSidecar();
const task = $task();
const channel = $channel();

const meta = computed(() => Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === task.slug));
const crew = computed(() => (channel.room ? ChannelView.crewOf(channel.room, channel.cast) : undefined));
const isArchived = computed(() => !!channel.room?.archived);
const chip = computed(() => ChannelView.chipOf({ task: meta.value?.task, isArchived: isArchived.value }));
const agents = computed(() => crew.value?.speakers.map(agentOf) ?? []);
const names = computed(() => crew.value?.speakers.map((one) => one.name).join(", ") ?? "");
</script>

<template>
  <ChannelHeader
    class="channel-title"
    :agents="agents"
    :meta="chip"
    :title="task.slug ? ChannelNames.said(sc.catalogue.value, task.slug) : ''"
  >
    <Tooltip v-if="agents.length" label="See who is in this channel">
      <IconButton
        icon="users"
        :label="`Members: ${names}`"
        :pressed="channel.isMembers"
        size="sm"
        @click="channel.toggleMembers()"
      />
    </Tooltip>
  </ChannelHeader>
</template>

<style scoped>
.channel-title {
  @apply min-h-9 border-0 bg-transparent p-0;
}
</style>
