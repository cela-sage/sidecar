<script lang="ts" setup>
import { MenuItem, MenuList } from "@cela/design";
import type { ArtifactMeta } from "~~/shared/types/artifact";

const {
  conversation,
  pages = [],
  slug,
} = defineProps<{
  conversation?: string;
  pages?: ArtifactMeta[];
  slug: string;
}>();
const emit = defineEmits<{ close: []; pick: [slug: string] }>();

const sidecar = $sidecar();
const artifact = $artifact();
const web = $web();
const actions = shallowRef<HTMLElement>();
provide(FACE_ACTIONS, actions);

const meta = computed(() => sidecar.metaOf(slug));
const others = computed(() => pages.filter((one) => one.slug !== slug));
const title = computed(() => (meta.value ? Artifacts.nameOf(meta.value) : deslug(slug)));

const open = (at: string, close: () => void): void => {
  close();
  emit("pick", at);
};
</script>

<template>
  <aside class="beside" :aria-label="title" data-region="pane-page">
    <PaneBar
      v-model:actions="actions"
      :can-grow="artifact.canGrow && !!conversation"
      closes="esc"
      @close="emit('close')"
    >
      <PaneName :has-menu="pages.length > 1" :name="title">
        <template v-if="meta" #icon><ArtifactKindIcon :meta="meta" :page="web.page" /></template>
        <template #menu="{ close }">
          <MenuList label="Pages">
            <MenuItem v-for="one in others" :key="one.slug" @click="open(one.slug, close)">
              <template #lead><ArtifactKindIcon :meta="one" /></template>
              <span class="name">{{ Artifacts.nameOf(one) }}</span>
            </MenuItem>
          </MenuList>
        </template>
      </PaneName>
    </PaneBar>
    <ArtifactSheet
      v-if="conversation"
      class="page"
      :conversation="conversation"
      :kind="meta?.kind"
      :path="meta?.path"
      :slug="slug"
    />
    <div v-else class="page read"><ArtifactFrame :slug="slug" /></div>
  </aside>
</template>

<style scoped>
.beside {
  @apply flex min-h-0 min-w-0 flex-col;
}

.page {
  @apply min-h-0 flex-1;
}

.read {
  @apply overflow-y-auto;
}

.name {
  @apply truncate;
}

.page > :deep([data-surface="raised"]:not([data-expanded="true"])) {
  @apply rounded-none border-0 bg-transparent;
}
</style>
