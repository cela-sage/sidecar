<script lang="ts" setup>
const { slug, text } = defineProps<{ slug: string; text: string }>();

const RENDER_MS = 250;

const look = useTheme();
const sidecar = $sidecar();
const frame = useTemplateRef<HTMLIFrameElement>("frame");
const { data: html } = useApi(() => api.artifact.render(slug, text), { debounce: RENDER_MS, watch: () => text });
let scroll = 0;

const onLoad = (): void => {
  const doc = frame.value?.contentDocument;
  doc?.documentElement.setAttribute("data-theme", look.theme.value);
  frame.value?.contentWindow?.scrollTo(0, scroll);
};

// Runs before the new page replaces the old one in the frame, which is the last moment the place can be read.
watch(html, () => {
  scroll = frame.value?.contentWindow?.scrollY ?? scroll;
});
watch(look.theme, (theme) => frame.value?.contentDocument?.documentElement.setAttribute("data-theme", theme));
</script>

<template>
  <div class="preview" data-region="task-preview">
    <iframe
      v-if="html"
      ref="frame"
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      :srcdoc="html"
      :title="`Preview of ${Tasks.nameOf(sidecar.catalogue, slug).name}`"
      @load="onLoad"
    />
    <p v-else class="state pending ink-breathe">Rendering the draft…</p>
  </div>
</template>

<style scoped>
.preview {
  @apply relative flex min-h-0 min-w-0 flex-col;
}

iframe {
  @apply block min-h-0 w-full flex-1 border-0;
}

.state {
  @apply state-line;
}

.pending {
  @apply flex-1 p-4 text-center;
}
</style>
