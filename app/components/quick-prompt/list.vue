<script lang="ts" setup>
import { type Agent, AgentAvatar, MenuItem, MenuLabel, MenuList, Tag } from "@cela/design";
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
    <MenuList
      v-if="picking"
      :autofocus="false"
      data-region="quick-prompt-menu"
      :label="menu.label"
      :rows="7"
      @point="emit('point', $event)"
    >
      <p v-if="!rows.length" class="none state-line">{{ menu.none }}</p>
      <template v-for="one in shown" :key="one.row.id">
        <MenuLabel v-if="one.hasHead">{{ one.row.group }}</MenuLabel>
        <MenuItem
          :current="one.isOn"
          :icon="one.face ? undefined : 'ticket'"
          :kbd="one.isOn ? '↵' : undefined"
          @click="emit('pick', one.row)"
          @mousedown.prevent
        >
          <span class="line">
            <AgentAvatar v-if="one.face" :size="20" v-bind="one.face" />
            <span class="name">{{ one.name }}</span>
          </span>
          <template v-if="one.meta" #end>
            <span class="meta">{{ one.meta }}</span>
          </template>
        </MenuItem>
      </template>
    </MenuList>
    <template v-else-if="tags.length">
      <MenuLabel>Goes with it</MenuLabel>
      <div class="tags">
        <Tag v-for="tag in tags" :key="tag.id" :agent="tag.agent" :kind="tag.kind">{{ tag.name }}</Tag>
      </div>
      <p class="note">Chief of Staff reads them with your prompt. Nobody else is woken.</p>
    </template>
    <MenuList v-else :autofocus="false" label="Tag anything">
      <MenuLabel>Tag anything</MenuLabel>
      <MenuItem v-for="one in HELP" :key="one.symbol" @click="emit('type', one.symbol)" @mousedown.prevent>
        <span class="line">
          <kbd class="ink-kbd">{{ one.symbol }}</kbd>
          <span class="name">{{ one.name }}</span>
        </span>
        <template #end>
          <span class="meta">{{ one.why }}</span>
        </template>
      </MenuItem>
    </MenuList>
  </div>
</template>

<style scoped>
.list {
  @apply box-border flex min-h-38 flex-col gap-px border-t border-t-line p-2;
}

.line {
  @apply flex min-w-0 items-center gap-2.5;
}

.name {
  @apply min-w-0 truncate;
}

.meta {
  @apply min-w-0 truncate ink-text-caption text-ink-tertiary;
}

.none {
  @apply p-2;
}

.tags {
  @apply flex flex-wrap gap-2 px-2 pt-1.5 pb-2.5;
}

.note {
  @apply m-0 px-2 pb-1.5 ink-text-small text-ink-tertiary;
}
</style>
