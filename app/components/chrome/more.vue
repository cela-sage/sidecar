<script lang="ts" setup>
import { Ellipsis, Power } from "@lucide/vue";
import type { ComponentPublicInstance } from "vue";

const presence = $presence();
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
  <UiPopover ref="popover" :estimated-height="190" placement="bottom" width="w-72">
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

.confirm {
  @apply flex flex-col gap-2 p-3.5;
}

.title {
  @apply typo-caption font-bold;
}

.about {
  @apply typo-caption text-muted;
}

.actions {
  @apply mt-1 flex justify-end gap-1.5;
}
</style>
