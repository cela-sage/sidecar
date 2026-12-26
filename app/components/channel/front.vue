<script lang="ts" setup>
import { useElementSize } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const task = $task();
const channel = $channel();
const { lead: projectLead } = $project();
const artifact = $artifact();
const sidecar = $sidecar();

const pages = computed(() => channel.artifacts.map(({ meta }) => meta));

const foot = useTemplateRef<HTMLElement>("foot");
const { height } = useElementSize(foot, undefined, { box: "border-box" });

const name = computed(() => (task.slug ? Tasks.saidOf(sidecar.catalogue, task.slug) : ""));
const isOpen = computed(() => !!channel.beside || !!channel.page);
// The prompt stands under whatever hears it: the thread wherever that is, else the channel or what covers it on the left.
const footAt = computed(() => {
  if (channel.thread) return channel.page ? "left" : "right";
  return isOpen.value ? "left" : "whole";
});

useShortcuts(
  {},
  { dismiss: channel.back, layer: Layer.Base, when: () => isOpen.value && !projectLead.isCalled && !artifact.isFull },
);
</script>

<template>
  <section
    class="front"
    :aria-label="name"
    data-region="channel-front"
    :data-open="isOpen"
    :style="{ '--foot': `${height}px` }"
  >
    <div class="stream" :data-hears="!channel.thread" :inert="!!channel.beside && !!channel.page">
      <ChannelHead :name="name" />
      <ChannelStream />
    </div>
    <Transition name="pane">
      <aside
        v-if="channel.beside"
        class="pane"
        :data-at="channel.page ? 'left' : 'right'"
        :data-hears="!!channel.thread || !!channel.page"
      >
        <ChannelThread v-if="channel.beside.kind === 'thread'" :channel-name="name" :root="channel.beside.root" />
        <ChannelMade v-else-if="channel.beside.kind === 'made'" :channel-name="name" />
        <ChannelDms v-else-if="channel.beside.kind === 'dms'" :channel-name="name" :pair="channel.beside.pair" />
        <ChannelDocument v-else :channel-name="name" />
      </aside>
    </Transition>
    <Transition name="pane">
      <PanePage
        v-if="channel.page"
        class="pane"
        data-at="right"
        :pages="pages"
        :slug="channel.page"
        @close="channel.back()"
        @pick="channel.showPage($event)"
      />
    </Transition>
    <div ref="foot" class="foot" :data-at="footAt">
      <ChannelClosed v-if="channel.room?.archived" />
      <ConversationPrompt v-else-if="projectLead.isCalled" />
      <ChannelComposer v-else :channel-name="name" />
    </div>
  </section>
</template>

<style scoped>
.front {
  @apply absolute inset-0 overflow-hidden bg-surface;
}

.stream {
  @apply absolute inset-y-0 left-0 flex w-full min-w-0 flex-col transition-[width] duration-slow ease-out motion-reduce:transition-none;
}

.front[data-open="true"] .stream {
  @apply w-1/2;
}

.pane {
  @apply absolute inset-y-0 left-0 z-2 flex w-1/2 min-w-0 flex-col border-l border-l-line bg-surface transition-[left] duration-slow ease-out motion-reduce:transition-none;
}

.pane[data-at="right"] {
  @apply left-1/2;
}

.pane-enter-from,
.pane-leave-to,
.pane-enter-from[data-at="right"],
.pane-leave-to[data-at="right"] {
  @apply left-full;
}

.foot {
  @apply absolute bottom-0 left-0 z-3 w-full transition-[width,left] duration-slow ease-out motion-reduce:transition-none;
}

.foot[data-at="left"],
.foot[data-at="right"] {
  @apply w-1/2;
}

.foot[data-at="right"] {
  @apply left-1/2;
}

.stream[data-hears="true"],
.pane[data-hears="true"] {
  --under: var(--foot);
}
</style>
