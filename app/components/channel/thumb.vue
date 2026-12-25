<script lang="ts" setup>
const { slug } = defineProps<{ slug: string }>();

const { isLoaded, isSeen, onLoad, theme } = useThemedFrame();
const src = PageFrame.srcOf(`/artifact/${encodeURIComponent(slug)}?cells=static`, theme);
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
  @apply pointer-events-none block h-100 w-160 origin-top-left scale-10 border-0 bg-canvas opacity-0 transition-opacity duration-base ease-out motion-reduce:transition-none;
}

.thumb[data-loaded="true"] iframe {
  @apply opacity-100;
}
</style>
