<script lang="ts" setup>
import { Download, Ellipsis, Power, RefreshCw } from "@lucide/vue";
import type { ComponentPublicInstance } from "vue";

const presence = $presence();
const claude = $claude();
const shown = computed(() => claude.state.output.slice(-8));
const popover = useTemplateRef<{ close: () => void }>("popover");
const cancel = useTemplateRef<ComponentPublicInstance>("cancel");
const online = ref<number>();
const isAsking = ref(false);

const opened = async (): Promise<void> => {
  isAsking.value = false;
  online.value = await presence.agentsOnline();
};

const ask = async (): Promise<void> => {
  isAsking.value = true;
  await nextTick();
  cancel.value?.$el.focus();
};

const stop = (): void => {
  popover.value?.close();
  void presence.stopAll();
};
</script>

<template>
  <UiPopover ref="popover" :estimated-height="440" placement="bottom" width="w-72">
    <template #trigger="{ open }">
      <UiIconButton
        aria-haspopup="menu"
        aria-label="More"
        data-region="org-more"
        data-tip="More"
        :aria-expanded="open"
        :icon="Ellipsis"
        size="sm"
        @click="opened"
      />
    </template>
    <div v-if="isAsking" class="confirm" role="alertdialog" aria-label="Stop all agents?">
      <span class="title">Stop {{ plural(online ?? 0, "agent") }}?</span>
      <span class="about">{{ Quit.REACH }}</span>
      <span class="actions">
        <UiButton ref="cancel" size="xs" variant="ghost" @click="popover?.close()">Cancel</UiButton>
        <UiButton size="xs" variant="destructive" @click="stop">Stop all</UiButton>
      </span>
    </div>
    <div v-else class="menu" role="menu" aria-label="More">
      <ChromeDetailRows />
      <UiMenuItem
        v-if="claude.pending"
        :data-tip="`${claude.state.installed?.version} to ${claude.pending}`"
        :disabled="claude.state.isUpdating"
        :icon="Download"
        @click="claude.update()"
        >{{ claude.state.isUpdating ? "Updating Claude Code" : "Update Claude Code" }}</UiMenuItem
      >
      <UiMenuItem v-else :icon="RefreshCw" @click="claude.check()">Check for a Claude Code update</UiMenuItem>
      <p v-if="claude.state.installed" class="version">
        Claude Code {{ claude.state.installed.version }}
        <template v-if="claude.installedOn">, installed {{ claude.installedOn }}</template>
      </p>
      <pre v-if="shown.length" class="output" aria-live="polite">{{ shown.join("\n") }}</pre>
      <UiMenuItem
        :data-tip="online === 0 ? 'No agent is online' : undefined"
        :disabled="!online"
        :icon="Power"
        tone="destructive"
        @click="ask"
        >Stop all agents</UiMenuItem
      >
    </div>
  </UiPopover>
</template>

<style scoped>
.menu {
  @apply flex flex-col gap-0.5 p-1;
}

.version {
  @apply px-2.5 pb-1 ink-text-caption text-ink-secondary;
}

.output {
  @apply mx-1 max-h-40 overflow-auto rounded-sm bg-surface-raised px-2 py-1.5 ink-text-meta whitespace-pre-wrap text-ink-secondary;
}

.confirm {
  @apply flex flex-col gap-2 p-3.5;
}

.title {
  @apply ink-text-caption font-medium;
}

.about {
  @apply ink-text-caption text-ink-secondary;
}

.actions {
  @apply mt-1 flex justify-end gap-1.5;
}
</style>
