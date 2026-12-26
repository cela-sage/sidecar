<script lang="ts" setup>
const { channelName, root } = defineProps<{ channelName: string; root: string }>();

const channel = $channel();
const helper = computed(() => $helper().of(root));
const items = computed(() =>
  channel.room ? ChannelView.paneOf({ channel: channel.room, cast: channel.cast, root }) : [],
);
const scroller = useTemplateRef<HTMLElement>("scroller");
useMarkedPost(scroller);
</script>

<template>
  <section class="thread" aria-label="Thread" data-region="channel-thread">
    <PaneHead :detail="`# ${channelName}`" title="Thread" @back="channel.back()" />
    <div ref="scroller" class="scroll">
      <div class="log" aria-label="Replies" role="log">
        <template v-for="item in items" :key="item.id">
          <ChannelPost v-if="item.kind === 'post'" :item="item" />
          <ConversationBlockNote v-else :text="item.text" :tip="item.tip" />
        </template>
        <HelperNow v-if="helper" :key="helper.id" class="now" :helper="helper" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.thread {
  @apply flex min-h-0 flex-1 flex-col;
}

.scroll {
  @apply flex min-h-0 flex-1 flex-col-reverse overflow-y-auto;
}

.log {
  @apply mx-auto box-border flex w-full max-w-220 flex-col gap-4 px-4 pt-6 pb-[calc(var(--under,0px)+--spacing(3))];
}

.now {
  @apply ml-12;
}
</style>
