<script lang="ts" setup>
import type { RuleAddress } from "~~/lib/rule/store";
import type { ChannelTab } from "~/utils/channel/view";
import { Chip, Tabs } from "@cela/design";
import { TicketBoard } from "~/utils/ticket/board";

const sc = useSidecar();
const task = $task();
const channel = $channel();
const ticket = $ticket();

const meta = computed(() => Tasks.of(sc.catalogue.value).find((one) => one.slug === task.slug));
const record = computed(() => Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === task.slug));

const scope = computed((): RuleAddress | undefined => {
  const project = record.value?.task.project;
  if (!project || !record.value) return undefined;
  if (channel.kind === "domain") return { project, domain: record.value.task.domain };
  return channel.kind === "team" ? { project, team: record.value.slug } : undefined;
});

const tabs = computed((): { id: ChannelTab; label: string; count?: number }[] => {
  const dms = channel.room?.dms.length ?? 0;
  const arts = channel.artifacts.total;
  return [
    { id: "messages", label: "Messages" },
    { id: "dms", label: "DMs", ...(dms ? { count: dms } : {}) },
    { id: "document", label: scope.value ? "Scope" : "Document" },
    { id: "arts", label: "Artifacts", ...(arts ? { count: arts } : {}) },
  ];
});

const pickTab = (id?: string): void => {
  const hit = tabs.value.find((one) => one.id === id);
  if (hit) channel.tab = hit.id;
};

const teamTickets = computed(() => {
  const project = record.value?.task.project;
  if (channel.kind !== "team" || !project || !task.slug) return undefined;
  return TicketBoard.ticketsOf(sc.catalogue.value, project).filter((one) => one.task.team === task.slug);
});
const waiting = computed(() => teamTickets.value?.filter(TicketBoard.waitsOnYou).length ?? 0);

const openBoard = (): void => {
  const project = record.value?.task.project;
  const team = task.slug;
  if (!project || !team) return;
  ticket.openBoard(project);
  ticket.filter = { team };
};
</script>

<template>
  <section
    class="front"
    :aria-label="task.slug ? Tasks.saidOf(sc.catalogue.value, task.slug) : 'Channel'"
    data-region="channel-front"
  >
    <header class="top window-head">
      <ChannelTitle />
      <div class="views">
        <Tabs label="Channel views" :model-value="channel.tab" :tabs="tabs" @update:model-value="pickTab" />
        <span class="spacer" />
        <Chip
          v-if="teamTickets"
          label="Board"
          :value="waiting ? `${waiting} ${waiting === 1 ? 'needs' : 'need'} you` : undefined"
          @click="openBoard"
        />
      </div>
    </header>

    <div class="body">
      <ChannelMessages v-if="channel.tab === 'messages'" :meta="meta" />
      <ChannelDms v-else-if="channel.tab === 'dms'" />
      <ChannelArtifact v-else-if="channel.tab === 'arts'" />
      <ChannelScope v-else-if="scope" :address="scope" :title="`Scope of ${record?.title}`" />
      <WorkstreamFront v-else />
    </div>
  </section>
</template>

<style scoped>
.front {
  @apply absolute inset-0 flex flex-col bg-surface;
}

.top {
  @apply flex flex-none flex-col gap-1.5 pt-3 pr-4 pl-5;
}

.views {
  @apply -ml-2.5 flex items-center gap-0.5;
}

.spacer {
  @apply flex-1;
}

.body {
  @apply relative flex min-h-0 flex-1;
}
</style>
