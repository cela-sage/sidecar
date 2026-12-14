<script lang="ts" setup>
import { type Agent, AgentAvatar, Tag } from "@cela/design";
import type { Role } from "~~/shared/types/task";
import type { MentionRow, MentionSymbol, Picking } from "~/utils/mentions";
import type { OrgConversation } from "~/utils/org";

export interface QuickTag {
  id: string;
  kind: "agent" | "ticket";
  name: string;
  agent?: Agent;
}

const { candidates, cursor, menu, picking, rows, tags } = defineProps<{
  candidates: OrgConversation[];
  cursor: number;
  menu: { label: string; none: string };
  picking?: Picking;
  rows: MentionRow[];
  tags: QuickTag[];
}>();
const emit = defineEmits<{ pick: [row: MentionRow]; point: [at: number]; type: [symbol: MentionSymbol] }>();

const HELP: { symbol: MentionSymbol; name: string; why: string }[] = [
  { symbol: "@", name: "Someone", why: "Point it at an agent in the tree" },
  { symbol: "#", name: "A conversation", why: "Bring a conversation in" },
  { symbol: "!", name: "A ticket", why: "Attach a ticket from the board" },
];

const ROLE: Record<Role, string> = {
  EA: "Chief of Staff",
  DL: "Domain Lead",
  SL: "Solution Lead",
  AL: "Accountable Lead",
  IC: "Contributor",
};

const WORDS: Record<MentionSymbol, (row: MentionRow, one?: OrgConversation) => { name: string; meta: string }> = {
  "@": (row, one) => ({ name: one?.agent?.name ?? row.name, meta: one?.role ? ROLE[one.role] : "" }),
  "#": (row, one) => ({ name: row.name, meta: one?.agent?.name ?? "" }),
  "!": (row) => ({ name: row.name, meta: "" }),
};

const shown = computed(() =>
  rows.map((row, at) => {
    const symbol = picking?.symbol ?? "@";
    const one = symbol === "!" ? undefined : candidates.find((each) => each.key === row.id);
    return {
      row,
      face: one ? faceOf({ name: one.agent?.name ?? one.name, role: one.role }) : undefined,
      ...WORDS[symbol](row, one),
      hasHead: at === 0 || rows[at - 1]?.group !== row.group,
      isOn: at === cursor,
    };
  }),
);
</script>

<template>
  <div class="list">
    <div v-if="picking" class="rows" role="listbox" :aria-label="menu.label" data-region="quick-prompt-menu">
      <p v-if="!rows.length" class="none">{{ menu.none }}</p>
      <template v-for="(one, at) in shown" :key="one.row.id">
        <span v-if="one.hasHead" class="head ink-label">{{ one.row.group }}</span>
        <button
          :aria-selected="one.isOn"
          class="row plain-button"
          :data-on="one.isOn"
          role="option"
          type="button"
          @click="emit('pick', one.row)"
          @mousedown.prevent
          @mousemove="emit('point', at)"
        >
          <AgentAvatar v-if="one.face" :size="24" v-bind="one.face" />
          <span v-else class="ticket"><TicketKind size="sm" /></span>
          <span class="name">{{ one.name }}</span>
          <span class="meta">{{ one.meta }}</span>
          <kbd v-if="one.isOn" class="ink-kbd key">↵</kbd>
        </button>
      </template>
    </div>
    <template v-else-if="tags.length">
      <span class="head ink-label">Goes with it</span>
      <div class="tags">
        <Tag v-for="tag in tags" :key="tag.id" :agent="tag.agent" :kind="tag.kind">{{ tag.name }}</Tag>
      </div>
      <p class="note">Chief of Staff reads them with your prompt. Nobody else is woken.</p>
    </template>
    <template v-else>
      <span class="head ink-label">Tag anything</span>
      <button
        v-for="one in HELP"
        :key="one.symbol"
        class="ink-menu__item help"
        type="button"
        @click="emit('type', one.symbol)"
        @mousedown.prevent
      >
        <kbd class="ink-kbd symbol">{{ one.symbol }}</kbd>
        <span class="name">{{ one.name }}</span>
        <span class="meta">{{ one.why }}</span>
      </button>
    </template>
  </div>
</template>

<style scoped>
.list {
  @apply box-border flex min-h-38 flex-col gap-px border-t border-t-line p-2;
}

.rows {
  @apply flex max-h-80 flex-col gap-px overflow-y-auto;
}

.head {
  @apply flex h-7 flex-none items-center px-2.5;
}

.row,
.help {
  @apply flex h-10 flex-none items-center gap-3 rounded-sm px-2.5 text-left text-ink;
}

.row {
  @apply border-0 bg-transparent;
}

.row[data-on="true"] {
  @apply bg-surface-raised;
}

.ticket {
  @apply grid size-6 flex-none place-items-center;
}

.symbol {
  @apply min-w-3 flex-none;
}

.name {
  @apply min-w-0 truncate ink-text-body;
}

.meta {
  @apply min-w-0 flex-1 truncate ink-text-small text-ink-tertiary;
}

.key {
  @apply flex-none text-ink-tertiary;
}

.none {
  @apply m-0 p-2.5 ink-text-small text-ink-secondary;
}

.tags {
  @apply flex flex-wrap gap-2 px-2.5 pt-1.5 pb-2.5;
}

.note {
  @apply m-0 px-2.5 pb-1.5 ink-text-small text-ink-tertiary;
}
</style>
