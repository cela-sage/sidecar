<script lang="ts" setup>
export type RowLook = "running" | "good" | "failed" | "asleep" | "warned";
export type RowTone = "soft" | "open";

const {
  isMono = false,
  isSubMono = false,
  isWorking = false,
  look,
  name,
  status,
  sub,
  tag,
  tone,
} = defineProps<{
  isMono?: boolean;
  isSubMono?: boolean;
  isWorking?: boolean;
  look?: RowLook;
  name: string;
  status?: string;
  sub?: string;
  tag?: string;
  tone?: RowTone;
}>();
</script>

<template>
  <div class="row" :data-tone="tone">
    <div class="main">
      <span
        v-if="look && !isWorking"
        class="dot"
        :aria-label="status"
        :class="{ breathe: look === 'running' }"
        :data-look="look"
        role="img"
      />
      <slot name="lead" />
      <div class="words">
        <div class="first">
          <span class="name" :data-mono="isMono">{{ name }}</span>
          <span v-if="tag" class="tag">{{ tag }}</span>
        </div>
        <span v-if="sub" class="sub" :data-mono="isSubMono">{{ sub }}</span>
      </div>
      <span v-if="status" class="status" :class="{ shimmer: isWorking }" :data-look="look">{{ status }}</span>
      <slot name="end" />
    </div>
    <slot />
  </div>
</template>

<style scoped>
.row {
  @apply relative flex flex-col rounded-md;
}

.row[data-tone="soft"] {
  @apply bg-surface-raised;
}

.row[data-tone="open"] {
  @apply bg-surface-raised;
}

@media (hover: hover) and (pointer: fine) {
  .row:hover {
    @apply bg-surface-raised;
  }
}

.main {
  @apply flex min-h-11.5 items-center gap-2.5 px-2 py-1.25;
}

.dot {
  @apply size-2 flex-none rounded-full;
}

.dot[data-look="running"] {
  @apply bg-invert;
}

.dot[data-look="good"] {
  @apply bg-success;
}

.dot[data-look="failed"] {
  @apply bg-danger;
}

.dot[data-look="warned"] {
  @apply bg-ink-tertiary;
}

.dot[data-look="asleep"] {
  @apply bg-line-strong;
}

.words {
  @apply flex min-w-0 flex-1 flex-col gap-px;
}

.first {
  @apply flex min-w-0 items-baseline gap-1.75;
}

.name,
.tag,
.sub {
  @apply overflow-hidden whitespace-nowrap;
  mask-image: linear-gradient(to right, black calc(100% - --spacing(5)), transparent);
}

.name {
  @apply min-w-0 flex-initial ink-text-small font-medium text-ink;
}

.name[data-mono="true"] {
  @apply font-mono ink-text-caption;
}

.tag {
  @apply min-w-0 flex-1 font-mono ink-text-caption text-ink-secondary;
}

.sub {
  @apply ink-text-caption text-ink-secondary;
}

.sub[data-mono="true"] {
  @apply font-mono;
}

.status {
  @apply flex-none ink-text-caption font-medium text-ink-secondary;
}

.status[data-look="failed"] {
  @apply text-danger;
}
</style>
