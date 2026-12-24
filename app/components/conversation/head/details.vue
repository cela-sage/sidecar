<script lang="ts" setup>
import { Button, ErrorLine, Icon, ListRow, MenuLabel, MenuSeparator, Tooltip } from "@cela/design";
import type { RunningRow } from "~~/shared/types/board";
import type { LiveSession } from "~~/shared/types/conversation/status";

const { session } = defineProps<{ session: LiveSession }>();
const emit = defineEmits<{ close: [] }>();

const chrome = useChrome();
const dock = $dock();
const turn = $turn();
const usage = $usage();
const presence = $presence();
const busy = $busy();
const stopping = ref<string>();
const stopFailed = ref<Partial<Record<string, string>>>({});

const repo = computed(() => session.cwd.split("/").findLast(Boolean));
const isBusy = computed(() => !presence.isOffline && !!busy.keys[session.key]?.doing);

const openRequest = (): void => {
  if (turn.state.request) window.open(turn.state.request.url, "_blank", "noopener");
};

const openRun = async ({ id }: RunningRow): Promise<void> => {
  emit("close");
  const failed = await dock.openAgentShell(session.key, id).catch(() => "Its output did not open in Run.");
  if (failed) chrome.toast(failed, "destructive");
};

// The menu stays open while a row stops, so a refusal stays under that row until Stop is pressed again.
const stop = async ({ id }: RunningRow): Promise<void> => {
  stopFailed.value = { ...stopFailed.value, [id]: undefined };
  stopping.value = id;
  const deny = await turn.stop(id);
  stopping.value = undefined;
  if (deny) stopFailed.value = { ...stopFailed.value, [id]: withNextStep(deny, "Press Stop again in a moment.") };
};
</script>

<template>
  <div class="facts">
    <ListRow v-if="turn.state.request" class="fact" @click="openRequest">
      <span class="label">Pull request</span>
      <span class="value">{{ turn.state.request.label }}</span>
      <Icon class="mark" name="arrowUpRight" :size="14" />
    </ListRow>
    <p v-if="turn.state.branch" class="fact">
      <span class="label">Branch</span>
      <span class="value">{{ turn.state.branch }}</span>
    </p>
    <p v-if="repo" class="fact">
      <span class="label">Folder</span>
      <span class="value">{{ repo }}</span>
    </p>
    <p v-if="turn.state.usd" class="fact">
      <span class="label">Cost so far</span>
      <span class="value">{{ TurnFigures.money(turn.state.usd) }}</span>
    </p>
  </div>
  <template v-if="turn.running.length">
    <MenuSeparator />
    <MenuLabel>In the background</MenuLabel>
    <div v-for="row in turn.running" :key="row.id" class="run">
      <ListRow v-if="row.kind === 'shell'" class="words" @click="openRun(row)">
        <span class="name" :data-kind="row.kind">{{ row.name }}</span>
        <span class="detail">{{ TurnFigures.rowMeta(row, turn.now) }}</span>
      </ListRow>
      <span v-else class="words">
        <span class="name" :data-kind="row.kind">{{ row.name }}</span>
        <span class="detail">{{ TurnFigures.rowMeta(row, turn.now) }}</span>
      </span>
      <Tooltip :label="row.canStop ? `Stops this ${row.kind}` : 'Stop its workflow from /workflows'">
        <Button :disabled="!row.canStop || stopping === row.id" size="sm" @click="stop(row)">Stop</Button>
      </Tooltip>
      <ErrorLine v-if="stopFailed[row.id]" class="stop-failed" :text="stopFailed[row.id] ?? ''" />
    </div>
  </template>
  <template v-if="usage.front && !presence.isOffline">
    <MenuSeparator />
    <UsageContextPanel :is-busy="isBusy" @done="emit('close')" />
  </template>
</template>

<style scoped>
.facts {
  @apply flex flex-col;
}

.fact {
  @apply m-0 flex h-8 min-w-0 items-center gap-3 px-2 text-left ink-text-small;
}

.label {
  @apply flex-1 text-ink-secondary;
}

.value {
  @apply min-w-0 truncate text-ink tabular-nums;
}

.mark {
  @apply -ml-1.5 flex-none text-ink-tertiary;
}

.detail {
  @apply min-w-0 truncate ink-text-meta text-ink-tertiary tabular-nums;
}

.run {
  @apply flex min-h-10 flex-wrap items-center gap-x-2.5 rounded-sm px-2 py-1;
}

.stop-failed {
  @apply basis-full;
}

.words {
  @apply flex min-w-0 flex-1 flex-col items-start gap-px text-left;
}

.name {
  @apply truncate ink-text-small-strong text-ink;
}

.name[data-kind="shell"] {
  @apply ink-text-meta-strong;
}
</style>
