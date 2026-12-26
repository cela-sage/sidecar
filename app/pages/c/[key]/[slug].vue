<script lang="ts" setup>
import { Button } from "@cela/design";

const route = useRoute();
const sidecar = $sidecar();
const artifact = $artifact();

const key = computed(() => String(route.params.key ?? ""));
const slug = computed(() => String(route.params.slug ?? ""));
const entry = computed(() => (sidecar.artifact?.slug === slug.value ? sidecar.artifact : sidecar.metaOf(slug.value)));
const title = computed(() => entry.value?.title || deslug(slug.value));
const isWeb = computed(() => entry.value?.kind === "web");

loadSidecar();

// Replaced on close so Back never walks through it.
const close = (): void => {
  void navigateTo(`/c/${key.value}`, { replace: true });
};
</script>

<template>
  <NuxtLayout>
    <main class="stage" :data-web="isWeb">
      <WebReader v-if="isWeb" :conversation="key" :slug="slug" />
      <ArtifactReader v-else :conversation="key" :slug="slug">
        <template #blank>
          <Button class="back" size="sm" @click="close">Back to the conversation</Button>
        </template>
      </ArtifactReader>
    </main>

    <div class="row" data-region="island-row" :data-quiet="artifact.isTyping && artifact.isWriting">
      <ArtifactHead :title="title" />
      <span class="spacer" />
      <CommentToggle shape="island" />
      <ChromeAction data-region="artifact-close" icon="x" shape="island" tip="Close the page" @click="close" />
    </div>
  </NuxtLayout>
</template>

<style scoped>
.stage {
  @apply absolute inset-0 overflow-y-auto px-0 pt-(--stage-top) pb-[calc(var(--dock-h,var(--dock-rest-h))_+_var(--gutter)_*_2)];
}

.stage[data-web="true"] {
  @apply flex overflow-hidden;
}

.back {
  @apply mt-3.5;
}

.row {
  @apply pointer-events-none absolute top-(--gutter) right-(--gutter) left-(--gutter) z-30 flex items-center gap-2 transition-opacity duration-quick ease-out motion-reduce:transition-none;
}

.row[data-quiet="true"] {
  @apply opacity-0;
}

.row[data-quiet="true"] > * {
  @apply pointer-events-none;
}

.row > * {
  @apply pointer-events-auto;
}

.row > .spacer {
  @apply pointer-events-none flex-1;
}
</style>
