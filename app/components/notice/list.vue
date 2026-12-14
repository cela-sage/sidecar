<script lang="ts" setup>
import { AgentAvatar, Badge, Icon } from "@cela/design";
import type { TaskMeta } from "~/utils/tasks";
import { TicketBoard } from "~/utils/ticket/board";

const stack = $noticeStack();
const notices = $notices();
const isEarlierOpen = ref(false);
const blocking = computed(() => stack.here.cards.length + stack.here.hiddenCards.length);
const sc = useSidecar();
const nav = $nav();

const leadOf = ({ task }: TaskMeta): string | undefined => {
  if (!task.team) return undefined;
  const [lead] = sc.sessions.value
    .filter(({ seat }) => seat?.role === "AL" && seat.team === task.team)
    .sort(Tasks.agentOrder);
  return lead ? (lead.agent?.name ?? nameOf(lead)) : undefined;
};

const isPassed = (meta: TaskMeta): boolean =>
  TicketBoard.reviewOf(meta).some((one) => one.key === "qa" && one.state === "done");
</script>

<template>
  <div class="needs" data-region="notice-list">
    <template v-if="blocking">
      <h2 class="section">
        Blocking an agent<span class="count">{{ blocking }}</span>
      </h2>
      <NoticeCard v-for="one in stack.here.cards" :key="one.id" :card="one" />
      <NoticeHiddenRow v-for="one in stack.here.hiddenCards" :key="one.id" :card="one" />
    </template>
    <template v-if="stack.here.signOffs.length">
      <h2 class="section">
        Finished, waiting for your sign-off<span class="count">{{ stack.here.signOffs.length }}</span>
      </h2>
      <button
        v-for="meta in stack.here.signOffs"
        :key="meta.slug"
        class="sign plain-button focusable"
        type="button"
        @click="nav.go({ kind: 'ticket', slug: meta.slug })"
      >
        <AgentAvatar
          v-if="leadOf(meta)"
          :animated="false"
          :size="18"
          v-bind="faceOf({ name: leadOf(meta) ?? '', role: 'AL' })"
        />
        <span class="sign-words">
          <span class="sign-title">{{ meta.title }}</span>
          <span class="sign-where">
            {{ meta.task.team ? `# ${meta.task.team}` : "No team yet" }}
            <Badge v-if="isPassed(meta)">QA passed</Badge>
          </span>
        </span>
        <span class="sign-verb">Sign off</span>
      </button>
    </template>
    <button
      v-if="notices.earlier.length"
      class="earlier plain-button focusable"
      type="button"
      :aria-expanded="isEarlierOpen"
      @click="isEarlierOpen = !isEarlierOpen"
    >
      <span class="earlier-label">Answered this week</span>
      <Icon class="chevron" name="chevronRight" :size="14" />
    </button>
    <ul v-if="isEarlierOpen" class="past" aria-label="Answered this week">
      <li v-for="row in notices.earlier" :key="row.id" class="past-row">
        <span class="past-line">{{ row.who }}, {{ row.where }}</span>
        <span class="past-what">{{ row.what }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.needs {
  @apply flex flex-col gap-2;
}

.section {
  @apply m-0 flex items-baseline gap-2 px-1.5 pt-2 ink-text-caption font-normal text-ink-secondary;
}

.count {
  @apply text-ink-tertiary;
}

.sign {
  @apply flex items-center gap-3 rounded-lg border-0 bg-surface-raised py-3 pr-3 pl-3.5 text-left text-ink hover:bg-line;
}

.sign-words {
  @apply flex min-w-0 flex-1 flex-col gap-0.5;
}

.sign-title {
  @apply ink-text-body-strong;
}

.sign-where {
  @apply flex items-center gap-1.5 ink-text-caption text-ink-secondary;
}

.earlier {
  @apply mt-1.5 flex h-8 items-center gap-2 rounded-md border-0 bg-transparent px-1.5 text-left ink-text-caption text-ink-secondary transition-colors duration-quick ease-out hover:text-ink;
}

.earlier-label {
  @apply flex-1;
}

.chevron {
  @apply transition-transform duration-quick ease-out;
}

.earlier[aria-expanded="true"] .chevron {
  @apply rotate-90;
}

.past {
  @apply m-0 flex list-none flex-col gap-2 p-0 px-1.5;
}

.past-row {
  @apply flex flex-col gap-0.5;
}

.past-line {
  @apply ink-text-caption text-ink-tertiary;
}

.past-what {
  @apply line-clamp-2 ink-text-small text-ink-secondary;
}

.sign-verb {
  @apply inline-flex h-7 flex-none items-center rounded-full bg-surface px-3 ink-text-small font-medium text-ink;
}
</style>
