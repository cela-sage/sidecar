<script lang="ts" setup>
import { ErrorLine, Icon, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";

const dock = $dock();
const front = useFrontRun();
const shell = useDockShell();

const { config, refused, tab: run } = front;
const failure = ref<string>();
const tabs = computed(() => dock.tabsOf(dock.front.key));
const hasShell = computed(() => tabs.value.some((one) => one.kind === "shell"));
const refusal = computed(() => failure.value ?? refused.value);

const tell = async (work: Promise<string | undefined>): Promise<void> => {
  failure.value = undefined;
  failure.value = await work;
};

const openShell = (): void => void tell(shell.open());

useShortcuts({
  "Alt+F12": () => dock.toggle(),
  "Mod+T": { run: openShell, when: () => dock.isOpen },
});
</script>

<template>
  <div v-if="dock.isReady" class="strip" data-region="dock-strip">
    <div v-if="tabs.length" class="tabs" role="tablist" :aria-label="`${dock.front.name}'s terminals and runs`">
      <DockTabs :tabs="tabs" @told="tell" />
    </div>
    <Tooltip v-if="!hasShell" kbd="⌥F12" :label="`Opens a terminal in ${dock.front.name}`">
      <button class="offer plain-button focusable" type="button" @click="openShell">
        <Icon name="terminal" :size="14" />
        Terminal
      </button>
    </Tooltip>
    <Tooltip v-if="config && !run" kbd="⌃R" :label="config.shown">
      <button
        class="offer plain-button focusable"
        type="button"
        :aria-label="`Run ${config.name}`"
        @click="front.run()"
      >
        <Icon name="play" :size="14" />
        {{ config.name }}
      </button>
    </Tooltip>
    <DockNew :is-opening="shell.isOpening.value" @shell="openShell" />
    <ErrorLine v-if="refusal" :text="refusal" />
  </div>
</template>

<style scoped>
.strip {
  @apply flex min-w-0 flex-1 items-center gap-1 pl-2;
}

.tabs {
  @apply flex min-w-0 scrollbar-none items-center gap-1 overflow-x-auto;
}

.offer {
  @apply inline-flex h-7 flex-none items-center gap-1.75 rounded-lg px-2.5 ink-text-meta text-ink-secondary transition-colors duration-instant ease-out;
}

.offer:hover {
  @apply bg-ink/5 text-ink;
}
</style>
