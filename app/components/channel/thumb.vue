<script lang="ts" setup>
import { useSeenOnce } from "@cela/design";

const { slug } = defineProps<{ slug: string }>();

const look = useTheme();
const root = useTemplateRef<HTMLElement>("root");
const frame = useTemplateRef<HTMLIFrameElement>("frame");
const isSeen = useSeenOnce(root);
const isLoaded = ref(false);
const src = PageFrame.srcOf(`/artifact/${encodeURIComponent(slug)}?cells=static`, look.theme.value);

const tell = (): void => PageFrame.tell({ frame: frame.value ?? undefined, theme: look.theme.value });

const onLoad = (): void => {
  isLoaded.value = true;
  tell();
};

watch(look.theme, tell);
</script>

<template>
  <span ref="root" class="thumb" aria-hidden="true" :data-loaded="isLoaded">
    <iframe
      v-if="isSeen"
      ref="frame"
      data-theme="light"
      sandbox="allow-scripts"
      tabindex="-1"
      title=""
      :src="src"
      @load="onLoad"
    />
  </span>
</template>

<style scoped>
.thumb {
  @apply relative block h-10 w-16 flex-none overflow-hidden rounded-md border border-line bg-surface;
}

iframe {
  @apply pointer-events-none block h-100 w-160 origin-top-left scale-10 border-0 bg-canvas opacity-0 transition-opacity duration-base ease-out;
}

.thumb[data-loaded="true"] iframe {
  @apply opacity-100;
}

@media (prefers-reduced-motion: reduce) {
  iframe {
    @apply transition-none;
  }
}
</style>
