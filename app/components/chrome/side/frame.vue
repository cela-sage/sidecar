<script lang="ts" setup>
const { openWidth } = defineProps<{ openWidth: number }>();

const rail = $rail();
const frame = useTemplateRef<HTMLElement>("frame");

useSideHover({ el: () => frame.value ?? undefined, openWidth: () => openWidth });
</script>

<template>
  <aside
    ref="frame"
    class="frame"
    aria-label="Every team and conversation"
    :data-held="rail.isHeld"
    data-region="workspace-tree"
  >
    <ChromeSide />
  </aside>
</template>

<style scoped>
.frame {
  @apply absolute inset-y-0 left-0 z-24 col-start-1 col-end-2 row-start-1 row-end-3 flex min-h-0 w-[min(var(--side-w),100%)] flex-col overflow-hidden bg-canvas transition-[width,box-shadow] duration-base ease-out motion-reduce:transition-none;
}

.shell[data-narrow="true"] .frame:is([data-held="true"], :has(:focus-visible)) {
  @apply w-(--side-open) shadow-float delay-150;
}
</style>
