<script lang="ts" setup>
import type { Seat, Size } from "~/utils/project";

const { mark, room } = defineProps<{ mark: Seat; room: Size }>();
const emit = defineEmits<{ send: [] }>();

const NAME_PX = 72;
const ASIDE = 96;

const np = $newProject();
const flow = $projectFlow();
const words = useTemplateRef<HTMLInputElement>("words");
const name = computed({ get: () => np.draft.name, set: np.setName });

// A long name is set smaller, so all of it stays on the stage.
const size = computed(() => {
  const width = Pen.width(name.value || "Name it", NAME_PX);
  return Math.round(Math.min(NAME_PX, (NAME_PX * (room.width - ASIDE)) / (width || 1)));
});
</script>

<template>
  <div class="name" :data-filming="flow.filming === 'name'" :style="{ '--y': `${mark.at[1] - mark.size / 2}px` }">
    <span class="mark">
      <ProjectFacePick
        :icon="np.draft.icon"
        :image="np.draft.image"
        :name="name"
        :under="words ?? undefined"
        @face="np.setFace"
      />
    </span>
    <input
      ref="words"
      v-model="name"
      class="words"
      aria-label="The project's name"
      placeholder="Name it"
      spellcheck="false"
      :style="{ '--font': `${size}px` }"
      @click.stop
      @keydown.enter.prevent.stop="emit('send')"
    />
  </div>
</template>

<style scoped>
.name {
  @apply absolute inset-x-0 top-(--y) flex flex-col items-center gap-5;
}

.mark {
  animation: come var(--duration-base) var(--ease-out) backwards;
}

.words {
  @apply field-sizing-content max-w-full min-w-20 border-0 bg-transparent p-0 text-center ink-text-display-xl text-(length:--font) leading-[1.2] font-medium text-ink caret-ink outline-none;
  animation: rise var(--duration-arrive) var(--ease-out) backwards;
}

.words::placeholder {
  @apply text-ink-tertiary;
}

.name[data-filming="true"] .mark {
  animation-delay: 900ms;
}

.name[data-filming="true"] .words {
  animation-delay: 1050ms;
}

@keyframes come {
  from {
    opacity: 0;
  }
}

@keyframes rise {
  from {
    translate: 0 --spacing(6);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .mark,
  .words {
    @apply animate-none;
  }
}
</style>
