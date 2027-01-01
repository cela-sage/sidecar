<script lang="ts" setup>
import { AgentAvatar, Fold, Icon, ListRow } from "@cela/design";
import { useElementHover, useIntervalFn } from "@vueuse/core";
import { sortBy } from "es-toolkit";

const READ_MS = 5000;

const nav = $nav();
const sidecar = $sidecar();
const { data: now, refresh } = useApi(api.footprint.read);
// No event tells how much memory a process takes, so it is read again while the shares show.
const reading = useIntervalFn(refresh, READ_MS, { immediate: false, immediateCallback: true });

const isOpen = ref(false);
const list = useTemplateRef("list");
const isPointed = useElementHover(list);
const order = ref<string[]>([]);

// Largest first, as the server sends them. Under the pointer no row moves, and a new one goes last.
watch([isPointed, now], ([isHeld]) => {
  const keys = now.value?.agents.map(({ key }) => key) ?? [];
  order.value = isHeld ? [...new Set([...order.value, ...keys])] : keys;
});
watch(isOpen, (isNow) => (isNow ? reading.resume() : reading.pause()));

const agents = computed(() =>
  sortBy(now.value?.agents ?? [], [({ key }) => order.value.indexOf(key)]).map(({ bytes, key, name }) => {
    const session = sidecar.sessionOf(key);
    return { bytes, face: faceOf({ ...session?.agent, name, role: session?.seat.role }), key, name };
  }),
);
</script>

<template>
  <div v-if="now" class="memory" data-region="settings-memory">
    <button class="head plain-button focusable" type="button" :aria-expanded="isOpen" @click="isOpen = !isOpen">
      <SettingsRow
        :detail="`${Math.round((now.bytes / now.mac) * 100)}% of this Mac's ${Count.gigabytes(now.mac)}`"
        name="Memory"
      >
        <span class="total">
          {{ Count.memory(now.bytes) }}
          <Icon class="chevron" name="chevronDown" :size="16" />
        </span>
      </SettingsRow>
    </button>
    <Fold class="fold" :open="isOpen">
      <div ref="list" class="rows">
        <div class="row">
          <span class="mark"><Icon name="appWindow" :size="20" /></span>
          <span class="name">Sidecar itself</span>
          <ProgressBar class="bar" label="Sidecar itself" :share="now.own / now.bytes" />
          <span class="value">{{ Count.memory(now.own) }}</span>
        </div>
        <TransitionGroup class="agents" name="agent" tag="div">
          <ListRow
            v-for="{ bytes, face, key, name } in agents"
            :key="key"
            class="row"
            @click="nav.go({ kind: 'conversation', key })"
          >
            <span class="mark"><AgentAvatar v-bind="face" :animated="false" :size="24" /></span>
            <span class="name">{{ name }}</span>
            <ProgressBar class="bar" :label="name" :share="bytes / now.bytes" />
            <span class="value">{{ Count.memory(bytes) }}</span>
          </ListRow>
        </TransitionGroup>
        <div v-if="now.terminal" class="row">
          <span class="mark"><Icon name="terminal" :size="20" /></span>
          <span class="name">Your terminal</span>
          <ProgressBar class="bar" label="Your terminal" :share="now.terminal / now.bytes" />
          <span class="value">{{ Count.memory(now.terminal) }}</span>
        </div>
      </div>
    </Fold>
  </div>
</template>

<style scoped>
.head {
  @apply w-full rounded-md text-left;
}

.total {
  @apply flex flex-none items-center gap-2 tabular-nums;
}

.chevron {
  @apply text-ink-tertiary transition-[rotate] duration-base ease-out;
}

.head[aria-expanded="true"] .chevron {
  @apply rotate-180;
}

.fold {
  @apply -mx-3;
}

.rows {
  @apply flex flex-col pt-1 pb-4;
}

.agents {
  @apply relative flex flex-col;
}

.agent-move {
  @apply transition-transform duration-slow ease-out motion-reduce:transition-none;
}

.agent-leave-active {
  @apply absolute transition-opacity duration-quick ease-out motion-reduce:transition-none;
}

.agent-leave-to {
  @apply opacity-0;
}

.row {
  @apply flex h-10 w-full items-center gap-3 rounded-md px-3 ink-text-body text-ink;
}

.mark {
  @apply flex size-6 flex-none items-center justify-center text-ink-secondary;
}

.name {
  @apply min-w-0 flex-1 truncate;
}

.bar {
  @apply w-40 flex-none;
}

.value {
  @apply w-16 flex-none text-right text-ink-secondary tabular-nums;
}
</style>
