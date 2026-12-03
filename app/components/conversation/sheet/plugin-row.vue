<script lang="ts" setup>
import { Lock } from "@lucide/vue";
import type { InstalledPlugin, PluginAdds } from "~~/shared/types/plugins";

export interface PluginTold {
  note: string;
  isGone?: boolean;
}

const {
  conversation,
  isFresh = false,
  plugin,
  refused,
  told,
  working,
} = defineProps<{
  conversation: string;
  isFresh?: boolean;
  plugin: InstalledPlugin;
  refused?: string;
  told?: PluginTold;
  working?: string;
}>();

const emit = defineEmits<{ flip: []; update: []; uninstall: []; reload: [] }>();

const isAsking = ref(false);
const isOpen = ref(false);
const adds = ref<PluginAdds[]>();

const tone = computed(() => {
  if (isFresh) return "soft";
  return isOpen.value ? "open" : undefined;
});

const toggle = async (): Promise<void> => {
  isOpen.value = !isOpen.value;
  if (!isOpen.value || adds.value) return;
  const url = `/api/sessions/${encodeURIComponent(conversation)}/plugins/details`;
  adds.value = await $fetch<PluginAdds[]>(url, { query: { id: plugin.id } }).catch(() => []);
};

const uninstall = (): void => {
  isAsking.value = false;
  emit("uninstall");
};
</script>

<template>
  <ConversationSheetRow
    class="plugin"
    is-sub-mono
    :name="plugin.name"
    :sub="plugin.from"
    :tag="plugin.version"
    :tone="tone"
    @click="toggle"
  >
    <template #lead>
      <UiIcon v-if="plugin.isLocked" aria-label="Locked" class="lock" :icon="Lock" size="xs" />
    </template>
    <template #end>
      <template v-if="isAsking">
        <UiButton size="xs" variant="outline" @click.stop="isAsking = false">Back</UiButton>
        <UiButton size="xs" variant="destructive" @click.stop="uninstall">Uninstall</UiButton>
      </template>
      <UiButton
        v-else-if="told?.isGone"
        data-tip="/reload-plugins"
        size="xs"
        variant="outline"
        @click.stop="emit('reload')"
      >
        Reload
      </UiButton>
      <template v-else>
        <span v-if="working" class="working shimmer" role="status">{{ working }}</span>
        <template v-else>
          <div v-if="!plugin.folder" class="actions">
            <UiButton data-tip="claude plugin update" size="xs" variant="outline" @click.stop="emit('update')">
              Update
            </UiButton>
            <UiButton size="xs" variant="outline" @click.stop="isAsking = true">Uninstall</UiButton>
          </div>
          <UiButton v-if="told" data-tip="/reload-plugins" size="xs" variant="outline" @click.stop="emit('reload')">
            Reload
          </UiButton>
          <div v-else-if="plugin.folder && !plugin.isLocked" class="actions">
            <UiButton data-tip="/reload-plugins" size="xs" variant="outline" @click.stop="emit('reload')"
              >Reload</UiButton
            >
          </div>
        </template>
        <ConversationSheetSwitch
          :is-locked="plugin.isLocked"
          :is-on="plugin.isEnabled"
          :label="plugin.name"
          :tip="plugin.isLocked ? 'The sidecar runs on this one, so it stays' : undefined"
          @flip="emit('flip')"
        />
      </template>
    </template>
    <span v-if="refused" class="told" data-failed="true" role="status">{{ refused }}</span>
    <span v-else-if="isAsking" class="told" role="status">
      Its skills and hooks stop in new sessions, and a reload stops them in this one.
    </span>
    <span v-else-if="told" class="told" role="status">{{ told.note }}</span>
    <span v-else-if="plugin.folder" class="told folder-note">
      It loads from {{ plugin.folder }}, so it has no Update or Uninstall. Delete the folder to remove it, and Reload
      brings in your edits.
    </span>
    <div v-if="isOpen" class="adds">
      <div v-for="add in adds" :key="add.kind" class="add">
        <span class="add-kind">{{ add.kind }}</span>
        <span class="add-items">{{ add.items }}</span>
      </div>
      <span v-if="!adds" class="told shimmer" role="status">Reading what it adds</span>
    </div>
  </ConversationSheetRow>
</template>

<style scoped>
.plugin {
  @apply cursor-pointer;
}

.lock {
  @apply flex-none text-ink-secondary;
}

.actions {
  @apply hidden flex-none items-center gap-2;
}

.working {
  @apply flex-none ink-text-caption text-ink-secondary;
}

.folder-note {
  @apply hidden;
}

@media (hover: hover) and (pointer: fine) {
  .plugin:hover .actions,
  .plugin:focus-within .actions {
    @apply flex;
  }

  .plugin:hover .folder-note {
    @apply block;
  }
}

@media (hover: none) {
  .actions {
    @apply flex;
  }
}

.told {
  @apply px-2 pb-2 ink-text-caption text-pretty text-ink-secondary;
}

.told[data-failed="true"] {
  @apply text-danger;
}

.adds {
  @apply flex flex-col gap-1.5 px-2 pb-2.5;
}

.add {
  @apply flex items-baseline gap-2;
}

.add-kind {
  @apply w-17 flex-none ink-text-caption text-ink-secondary;
}

.add-items {
  @apply min-w-0 flex-1 font-mono ink-text-caption text-ink;
}
</style>
