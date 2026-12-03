<script lang="ts">
import { onClickOutside, useEventListener } from "@vueuse/core";
import type { Component } from "vue";

export interface MoreItem {
  icon: Component;
  key: "id" | "link" | "open" | "read";
  label: string;
  meta?: string;
  tip: string;
}
</script>

<script lang="ts" setup>
const WIDTH = 252;
const MARGIN = 8;
const GAP = 6;

const { anchor, items } = defineProps<{ anchor: HTMLElement; items: MoreItem[] }>();
const emit = defineEmits<{ close: []; pick: [key: MoreItem["key"]] }>();

const panel = useTemplateRef<HTMLElement>("panel");
const at = ref({ left: -9999, top: -9999 });

const place = (): void => {
  const height = panel.value?.offsetHeight ?? 0;
  const box = anchor.getBoundingClientRect();
  const left = Math.min(Math.max(MARGIN, box.right - WIDTH), window.innerWidth - WIDTH - MARGIN);
  const below = box.bottom + GAP;
  const top = below + height + MARGIN <= window.innerHeight ? below : Math.max(MARGIN, box.top - GAP - height);
  at.value = { left, top };
};

const buttons = (): HTMLElement[] => [...(panel.value?.querySelectorAll<HTMLElement>("button") ?? [])];

const move = (step: number): void => {
  const list = buttons();
  const active = document.activeElement;
  const now = active instanceof HTMLElement ? list.indexOf(active) : -1;
  const edge = step > 0 ? 0 : list.length - 1;
  const next = now < 0 ? edge : (now + step + list.length) % list.length;
  list[next]?.focus();
};

onMounted(() => {
  place();
  panel.value?.focus();
});
onClickOutside(panel, () => emit("close"), { ignore: [anchor] });
useEventListener(window, "keydown", (event: KeyboardEvent) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === "Escape") {
    event.preventDefault();
    emit("close");
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    move(event.key === "ArrowDown" ? 1 : -1);
  } else if (event.key.toLowerCase() === "l") {
    event.preventDefault();
    emit("pick", "link");
  }
});
useEventListener(
  window,
  "scroll",
  ({ target }) => {
    if (!(target instanceof Node) || !panel.value?.contains(target)) emit("close");
  },
  { capture: true, passive: true },
);
useEventListener(window, "resize", () => emit("close"));
</script>

<template>
  <Teleport to="body">
    <div
      ref="panel"
      class="menu"
      role="menu"
      aria-label="More actions"
      data-region="channel-more"
      tabindex="-1"
      :style="{ left: `${at.left}px`, top: `${at.top}px`, width: `${WIDTH}px` }"
    >
      <button
        v-for="one in items"
        :key="one.key"
        class="item plain-button focusable"
        role="menuitem"
        type="button"
        :data-item="one.key"
        :data-tip="one.tip"
        data-tip-align="center"
        data-tip-side="left"
        @click="emit('pick', one.key)"
      >
        <UiIcon class="icon" :icon="one.icon" size="sm" />
        <span class="label">{{ one.label }}</span>
        <span v-if="one.meta" class="meta">{{ one.meta }}</span>
      </button>
    </div>
  </Teleport>
</template>

<style scoped>
.menu {
  @apply fixed z-50 box-border flex flex-col rounded-xl border border-line bg-surface p-1.5 shadow-float outline-none;
  animation: rise var(--duration-quick) var(--ease-out);
  transform-origin: top right;
}

.item {
  @apply flex h-8 items-center gap-2.5 rounded-lg border-0 bg-transparent px-2.5 text-left ink-text-body font-medium text-ink;
}

.icon {
  @apply flex-none text-ink-secondary;
}

.label {
  @apply min-w-0 flex-1 truncate;
}

.meta {
  @apply flex-none ink-text-meta text-ink-tertiary;
}

@media (hover: hover) and (pointer: fine) {
  .item:hover {
    @apply bg-surface-raised;
  }
}

.item:focus-visible {
  @apply bg-surface-raised;
}

@keyframes rise {
  from {
    opacity: 0;
    scale: 0.97;
  }
}

@media (prefers-reduced-motion: reduce) {
  .menu {
    animation: none;
  }
}
</style>
