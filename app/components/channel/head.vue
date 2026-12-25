<script lang="ts" setup>
import { IconButton, MenuItem, MenuList, Tooltip } from "@cela/design";
import { TicketBoard } from "~/utils/ticket/board";
import type { RuleAddress } from "~~/lib/rule/store";

const FACES = 4;

const { name } = defineProps<{ name: string }>();

const sidecar = $sidecar();
const task = $task();
const channel = $channel();
const ticket = $ticket();
const cover = $cover();
const nav = $nav();

const meta = computed(() => Tasks.withDomains(sidecar.catalogue).find((one) => one.slug === task.slug));
const project = computed(() => meta.value?.task.project);
const faces = computed(() => channel.crew.slice(0, FACES));
const isJobs = computed(() => channel.kind === "jobs");
const isMade = computed(() => channel.beside?.kind === "made");

const rules = computed((): RuleAddress | undefined => {
  if (!project.value || !meta.value || channel.kind === "other" || isJobs.value) return undefined;
  if (channel.kind === "domain") return { project: project.value, domain: meta.value.task.domain };
  return { project: project.value, team: meta.value.slug };
});
const hasTickets = computed(() => {
  if (!project.value) return false;
  return TicketBoard.ticketsOf(sidecar.catalogue, project.value).some(
    (one) => one.task.team === task.slug || (channel.kind === "domain" && one.task.domain === meta.value?.task.domain),
  );
});

const openBoard = (): void => {
  if (!project.value || !task.slug || !meta.value) return;
  const filter = channel.kind === "domain" ? { domain: meta.value.task.domain } : { team: task.slug };
  ticket.openBoard(project.value);
  ticket.filter = filter;
};

const act = (close: () => void, run: () => void): void => {
  close();
  run();
};
</script>

<template>
  <header class="head window-head">
    <span class="hash" aria-hidden="true">#</span>
    <h1 class="name">{{ name }}</h1>
    <Popover v-if="faces.length && !isJobs" align="end" placement="bottom" width="w-64">
      <template #trigger>
        <Tooltip label="Who is here">
          <button class="pile plain-button focusable" aria-label="Who is here" type="button">
            <ChannelFace
              v-for="one in faces"
              :key="one.key"
              class="face"
              is-stacked
              look="faded"
              :size="24"
              :speaker="one"
            />
          </button>
        </Tooltip>
      </template>
      <template #default="{ close }">
        <MenuList class="people" label="Who is here">
          <MenuItem
            v-for="one in channel.crew"
            :key="one.key"
            @click="act(close, () => nav.go({ kind: 'conversation', key: one.key }))"
          >
            <template #lead><ChannelFace look="faded" :size="24" :speaker="one" /></template>
            {{ one.name }}
            <template #end><OrgAgentRoleTag :role="one.role" /></template>
          </MenuItem>
        </MenuList>
      </template>
    </Popover>
    <span class="ends">
      <Tooltip v-if="channel.artifacts.length" label="What they made">
        <IconButton
          icon="layers"
          label="What they made"
          :pressed="isMade"
          @click="isMade ? channel.back() : channel.show({ kind: 'made' })"
        />
      </Tooltip>
      <Popover v-if="!isJobs" align="end" placement="bottom" width="w-56">
        <template #trigger>
          <Tooltip label="More"><IconButton icon="more" label="More" /></Tooltip>
        </template>
        <template #default="{ close }">
          <MenuList label="More">
            <MenuItem v-if="hasTickets" @click="act(close, openBoard)">Tickets</MenuItem>
            <MenuItem v-if="rules" @click="act(close, () => rules && cover.openRules(rules))">Rules</MenuItem>
            <MenuItem @click="act(close, () => channel.show({ kind: 'document' }))">Document</MenuItem>
            <MenuItem v-if="channel.room?.dms.length" @click="act(close, () => channel.show({ kind: 'dms' }))">
              Between agents
            </MenuItem>
          </MenuList>
        </template>
      </Popover>
    </span>
  </header>
</template>

<style scoped>
.head {
  @apply flex h-16 flex-none items-center gap-2 border-b border-b-line pr-3 pl-4;
}

.hash {
  @apply flex-none ink-text-body-lg text-ink-tertiary;
}

.name {
  @apply m-0 min-w-0 flex-1 truncate ink-text-subheading font-medium;
}

.pile {
  @apply flex flex-none items-center rounded-full border-0 bg-transparent p-1;
}

.face:not(:first-child) {
  @apply -ml-1.5;
}

.people {
  @apply max-h-90 overflow-y-auto;
}

.ends {
  @apply flex flex-none items-center gap-0.5;
}
</style>
