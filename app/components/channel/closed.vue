<script lang="ts" setup>
import { Button, ErrorLine, Tooltip } from "@cela/design";

const sidecar = $sidecar();
const task = $task();
const channel = $channel();
const desk = $desk();
const failure = ref<string>();

const meta = computed(() => Tasks.of(sidecar.catalogue).find((one) => one.slug === task.slug));
const said = computed(() => (channel.room ? ChannelView.closedOf(channel.room, channel.cast) : ""));

const restore = async (): Promise<void> => {
  if (!meta.value) return;
  failure.value = undefined;
  failure.value = await desk.restore(meta.value);
};
</script>

<template>
  <div class="closed">
    <span class="said">{{ said }}</span>
    <Tooltip v-if="meta" label="Its agents stay asleep">
      <Button size="sm" variant="secondary" @click="restore">Restore</Button>
    </Tooltip>
    <ErrorLine v-if="failure" class="failed" :text="failure" />
  </div>
</template>

<style scoped>
.closed {
  @apply mx-auto mb-4 box-border flex w-[calc(100%-2*--spacing(4))] max-w-212 flex-wrap items-center gap-3 rounded-xl bg-surface-raised py-3 pr-3 pl-4 [--ink-fill:var(--surface)];
}

.said {
  @apply min-w-0 flex-1 ink-text-body text-pretty;
}

.failed {
  @apply basis-full;
}
</style>
