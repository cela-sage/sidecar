<script lang="ts" setup>
import { Button, ErrorLine, Icon, Tooltip } from "@cela/design";
import { useNow } from "@vueuse/core";
import type { TaskMeta } from "~/utils/workstream/look";

const { meta } = defineProps<{ meta?: TaskMeta }>();

const channel = $channel();
const desk = $desk();
const sc = useSidecar();
const restoreFailure = ref<string>();

const restore = async (meta: TaskMeta): Promise<void> => {
  restoreFailure.value = undefined;
  restoreFailure.value = await desk.restore(meta);
};
const now = useNow({ interval: 60_000 });

// A string, so the stream rebuilds when the day turns and not every minute, which would redraw every post.
const day = computed(() => now.value.toDateString());
const items = computed(() =>
  channel.room
    ? ChannelView.streamOf({
        channel: channel.room,
        cast: channel.cast,
        since: channel.since,
        now: new Date(day.value),
      })
    : [],
);
const closed = computed(() => (channel.room ? ChannelView.closedOf(channel.room, channel.cast) : ""));

const open = (id: string): void => {
  channel.thread = id;
};

watch(
  () => channel.mark,
  async (id) => {
    if (!id) return;
    await nextTick();
    document.querySelector(`[data-region="channel-log"] [data-post="${id}"]`)?.scrollIntoView({ block: "center" });
  },
  { immediate: true },
);
</script>

<template>
  <div class="messages">
    <div class="column">
      <ChannelBoard />
      <div class="scroll">
        <div class="log" role="log" aria-label="Messages" data-region="channel-log">
          <p v-if="channel.room && !items.length" class="empty">
            Nothing here yet. The kickoff and every agent spawned for this workstream land here.
          </p>
          <template v-for="item in items" :key="item.id">
            <ChannelPost
              v-if="item.kind === 'post'"
              :is-focused="item.id === channel.thread || item.id === channel.mark"
              :item="item"
              @thread="open"
            />
            <ChannelLine v-else-if="item.kind === 'system'" :item="item" />
            <ChannelFold v-else-if="item.kind === 'fold'" :item="item" />
            <div v-else class="divider" role="separator">{{ item.text }}</div>
          </template>
        </div>
      </div>
      <div v-if="channel.room?.archived" class="closed">
        <Icon class="closed-icon" name="archive" />
        <span class="closed-text">{{ closed }}</span>
        <Tooltip v-if="meta" label="Brings the workstream and its channel back, and its agents stay offline">
          <Button size="sm" variant="secondary" @click="restore(meta)">Restore</Button>
        </Tooltip>
        <ErrorLine v-if="restoreFailure" class="restore-failed" :text="restoreFailure" />
      </div>
      <div v-else-if="channel.room" class="foot">
        <ChannelComposer :placeholder="`Message # ${Tasks.saidOf(sc.catalogue.value, channel.room.slug)}`" />
      </div>
    </div>
    <ChannelPostThread v-if="channel.thread" :root="channel.thread" />
    <ChannelMembers v-else-if="channel.isMembers" />
  </div>
</template>

<style scoped>
.messages {
  @apply @container relative flex min-h-0 min-w-0 flex-1;
}

.column {
  @apply flex min-w-0 flex-1 flex-col;
}

.scroll {
  @apply flex min-h-0 flex-1 flex-col-reverse overflow-y-auto;
}

.log {
  @apply mx-auto box-border flex w-full max-w-180 flex-col gap-3.5 px-6 pt-4.5 pb-2;
}

.empty {
  @apply state-line py-10 text-center;
}

.divider {
  @apply flex items-center gap-3 ink-text-caption text-ink-tertiary before:h-px before:flex-1 before:bg-line before:content-[''] after:h-px after:flex-1 after:bg-line after:content-[''];
}

.foot {
  @apply mx-auto box-border w-full max-w-180 flex-none px-6 pt-2 pb-(--float-clear);
}

.closed {
  @apply mx-auto mb-(--float-clear) box-border flex w-full max-w-180 flex-none flex-wrap items-center gap-3 rounded-xl bg-surface-raised py-3 pr-3 pl-4;
}

.restore-failed {
  @apply basis-full;
}

.closed-icon {
  @apply flex-none text-ink-secondary;
}

.closed-text {
  @apply min-w-0 flex-1 ink-text-body text-pretty;
}
</style>
