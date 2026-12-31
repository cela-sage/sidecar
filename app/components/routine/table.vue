<script lang="ts" setup>
import { Table } from "@cela/design";
import { useNow } from "@vueuse/core";

const SHOWN = 8;

const { ids } = defineProps<{ ids: string[] }>();

const book = $routine();
const nav = $nav();
const front = $frontProject();
const sidecar = $sidecar();
const now = useNow({ interval: 60_000 });

const cast = computed(() => ChannelCast.castOf({ members: [], removed: [] }, sidecar.sessions));
const rows = computed(() => ComingDays.rows(book.among(ids), now.value.getTime()));
const shown = computed(() => (rows.value.length > SHOWN + 1 ? rows.value.slice(0, SHOWN) : rows.value));
const more = computed(() => rows.value.length - shown.value.length);
const over = computed(() => ids.length - rows.value.length);

const open = (row?: ComingRow): void => {
  const project = row?.project ?? front.project?.key;
  if (!project) return;
  nav.go({ kind: "coming", project });
  book.opened = row?.id;
};
</script>

<template>
  <ConversationBubble class="table">
    <Table v-if="rows.length" :dim="4">
      <thead>
        <tr>
          <th>Next</th>
          <th>What</th>
          <th>Who</th>
          <th>When</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in shown" :key="row.id" class="row">
          <td class="next">{{ row.next }}</td>
          <td>
            <button class="open plain-button" type="button" @click="open(row)">{{ row.title }}</button>
          </td>
          <td>
            <span class="who">
              <ChannelFace :size="20" :speaker="ChannelCast.speaker(cast, row.key)" />
              {{ ChannelCast.speaker(cast, row.key).name }}
            </span>
          </td>
          <td>{{ row.pace }}</td>
        </tr>
      </tbody>
    </Table>
    <button v-if="more" class="foot more plain-button focusable" type="button" @click="open()">
      {{ more }} more in Coming up
    </button>
    <p v-if="over" class="foot">
      {{ rows.length ? `${over} more ${does(over, "is")} over or removed` : "All of this is over or removed" }}
    </p>
  </ConversationBubble>
</template>

<style scoped>
.table {
  @apply pb-7 ink-text-body;
}

.table :deep(tbody :is(th, td)) {
  @apply py-2;
}

.row {
  @apply relative;
}

.row:hover {
  background-image: linear-gradient(color-mix(in srgb, var(--ink) 5%, transparent) 0 0);
}

.next {
  @apply whitespace-nowrap tabular-nums;
}

.open {
  @apply border-0 bg-transparent p-0 text-left ink-text-body text-ink outline-none;
}

.open::after {
  @apply absolute inset-0 rounded-sm content-[""];
}

.open:focus-visible::after {
  @apply outline-2 outline-focus-ring;
}

.who {
  @apply flex items-center gap-1.5 whitespace-nowrap;
}

.foot {
  @apply m-0 pt-2 ink-text-small text-ink-secondary;
}

.more {
  @apply border-0 bg-transparent px-0 pb-0 text-left;
}
</style>
