<script lang="ts" setup>
import type { HookList, HookPlace, SettingsHook } from "~~/shared/types/hooks";

const { conversation } = defineProps<{ conversation: string }>();
const emit = defineEmits<{ close: [] }>();

const LONG_CHARS = 70;
const PLACE: Record<HookPlace, string> = { user: "All projects", project: "Project", local: "Only you" };

const links = useLinks();

const list = ref<HookList>();
const query = ref("");
const opened = ref<string>();

const needle = computed(() => query.value.trim().toLowerCase());
const hooks = computed(() =>
  (list.value?.hooks ?? []).filter((one) =>
    `${one.event} ${one.matcher} ${one.command}`.toLowerCase().includes(needle.value),
  ),
);
const groups = computed(() => [...Map.groupBy(hooks.value, (one) => one.event)]);
const isNone = computed(() => !!list.value && !list.value.hooks.length);

onMounted(async () => {
  list.value = await $fetch<HookList>(`/api/sessions/${encodeURIComponent(conversation)}/hooks`).catch(
    (): HookList => ({ file: "", hooks: [] }),
  );
});

const openFile = (): void => {
  if (!list.value?.file) return;
  void links.open(list.value.file);
  emit("close");
};

const isLong = ({ command }: SettingsHook): boolean => command.length > LONG_CHARS;
</script>

<template>
  <ConversationSheetFrame meta="read only" title="Hooks" @close="emit('close')">
    <template #head>
      <span class="line">
        These live in your settings, and this list only reads them.
        <button class="file plain-button focusable" type="button" @click="openFile">Open settings.json</button>
        takes you to the file.
      </span>
      <ConversationSheetSearch v-if="!isNone" v-model="query" placeholder="Search hooks" />
    </template>

    <ConversationSheetNote v-if="!list">Reading your hooks</ConversationSheetNote>
    <ConversationSheetNote v-else-if="isNone">No hooks in your settings.</ConversationSheetNote>
    <ConversationSheetNote v-else-if="!hooks.length">No hook matches {{ query.trim() }}</ConversationSheetNote>
    <ConversationSheetBody v-else>
      <template v-for="[event, rows] in groups" :key="event">
        <ConversationSheetGroup :count="rows.length" :title="event" />
        <ConversationSheetRow
          v-for="hook in rows"
          :key="hook.id"
          class="hook"
          is-mono
          is-sub-mono
          :name="hook.matcher"
          :sub="opened === hook.id ? undefined : hook.command"
          :tag="PLACE[hook.place]"
          :tone="opened === hook.id ? 'open' : undefined"
        >
          <template #end>
            <UiButton v-if="opened !== hook.id && isLong(hook)" size="xs" variant="outline" @click="opened = hook.id">
              Read all
            </UiButton>
          </template>
          <div v-if="opened === hook.id" class="block" tabindex="0">{{ hook.command }}</div>
        </ConversationSheetRow>
      </template>
    </ConversationSheetBody>
  </ConversationSheetFrame>
</template>

<style scoped>
.line {
  @apply ink-text-caption text-pretty text-ink-secondary;
}

.file {
  @apply border-0 bg-transparent p-0 ink-text-caption font-medium text-ink;
}

.file:hover {
  @apply text-ink;
}

.block {
  @apply mx-2 mb-2 max-h-52 overflow-auto rounded-md bg-canvas px-2.5 py-2 font-mono ink-text-caption wrap-anywhere whitespace-pre-wrap;
}
</style>
