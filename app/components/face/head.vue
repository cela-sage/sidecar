<script lang="ts" setup>
import { CutText, Icon, IconButton, Tooltip } from "@cela/design";

const sc = useSidecar();
const chrome = useChrome();
const stage = $face();
const artifact = $artifact();
const web = $web();
const review = useReview();
const made = useMade();
const talker = useTalker(() => sc.sessionKey.value);
const { go, here } = useFacePlaces();
const picked = useConversationPick("fl:picks");
const actions = useTemplateRef<HTMLElement>("actions");
const isMenuOpen = ref(false);

const file = computed(() => (here.value === "files" ? picked.value : undefined));
const page = computed(() => (here.value ? undefined : made.picked.value));
const name = computed(() => {
  if (page.value) return Artifacts.nameOf(page.value);
  if (file.value) return basename(file.value);
  return here.value ? FACE_PLACES[here.value].label : `What ${talker.value.name} made`;
});
const icon = computed(() => (here.value ? FACE_PLACES[here.value].icon : "layers"));
const canGrow = computed(() => artifact.canGrow && !!(page.value ?? file.value));

watch(actions, (el) => (stage.actions = el ?? undefined));
onScopeDispose(() => (stage.actions = undefined));
review.listen(() => stage.isOpen);
</script>

<template>
  <header class="head window-head" data-region="face-head">
    <Tooltip v-if="file && !stage.isDocked" label="All files">
      <IconButton icon="chevronLeft" label="All files" @click="go('files')" />
    </Tooltip>
    <Popover v-model:open="isMenuOpen" align="start" placement="bottom" width="w-88">
      <template #trigger>
        <button
          class="pill plain-button focusable"
          aria-haspopup="menu"
          :aria-expanded="isMenuOpen"
          data-region="face-name"
          type="button"
        >
          <ArtifactKindIcon v-if="page" :meta="page" :page="web.page" />
          <Icon v-else class="icon" :name="icon" :size="16" />
          <CutText class="name" :text="name" />
          <Icon class="icon" name="chevronDown" :size="14" />
        </button>
      </template>
      <template #default="{ close }"><FaceMenu @close="close" /></template>
    </Popover>
    <div ref="actions" class="actions" />
    <span class="ends">
      <Tooltip v-if="canGrow" kbd="F" label="Fullscreen">
        <IconButton icon="maximize" label="Fullscreen" @click="artifact.isFull = true" />
      </Tooltip>
      <Tooltip label="Close">
        <IconButton icon="x" label="Close" @click="chrome.view.close()" />
      </Tooltip>
    </span>
  </header>
</template>

<style scoped>
.head {
  @apply @container/face flex h-16 flex-none items-center gap-2 border-b border-b-line pr-3 pl-3.5;
}

/* Ink wraps a popover's trigger in a span, and that span is what has to give way beside the actions. */
.head > :deep(.ink-popover__trigger) {
  @apply min-w-0 shrink;
}

.pill {
  @apply flex h-10 max-w-full min-w-0 items-center gap-2 rounded-full border-0 bg-surface-raised px-3.5 text-left text-ink transition-colors duration-quick ease-out hover:bg-line;
}

.pill[aria-expanded="true"] {
  @apply bg-line;
}

.icon {
  @apply flex-none text-ink-secondary;
}

.name {
  @apply ink-text-body-strong;
}

.actions {
  @apply flex min-w-min flex-1 items-center justify-end gap-1;
}

.ends {
  @apply flex flex-none items-center gap-0.5;
}
</style>
