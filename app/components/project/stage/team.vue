<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import type { DraftTeam } from "~/utils/project";

const { team } = defineProps<{ team: DraftTeam }>();
const emit = defineEmits<{ lift: [event: PointerEvent]; menu: [event: MouseEvent] }>();

const NAME_MOST = 60;

const chart = $projectChart();
const hand = $projectTeam();
const field = useTemplateRef<HTMLInputElement>("field");
const name = ref("");

const isTyping = computed(() => hand.typing === team.id);
const carried = computed(() => (hand.carried?.id === team.id ? hand.carried : undefined));
const canMove = computed(() => chart.domains.length > 1 || chart.domains.some(({ teams }) => teams.length > 1));
const hint = computed(() => (canMove.value ? "Click to rename, drag to move" : "Click to rename"));

watch(isTyping, async (now) => {
  if (!now) return;
  name.value = team.name;
  await nextTick();
  field.value?.focus({ preventScroll: true });
  field.value?.select();
});
</script>

<template>
  <li class="team" :data-carried="!!carried" :data-typing="isTyping" @contextmenu.prevent="emit('menu', $event)">
    <label v-if="isTyping" class="name">
      <i class="hash" aria-hidden="true">#</i>
      <input
        ref="field"
        v-model="name"
        :aria-label="`${team.name}'s name`"
        class="field"
        :maxlength="NAME_MOST"
        type="text"
        @blur="hand.rename(team.id, name)"
        @keydown.enter.prevent="hand.rename(team.id, name)"
        @keydown.esc.prevent.stop="hand.leave"
      />
    </label>
    <template v-else>
      <Tooltip :label="hint" side="bottom">
        <button
          class="name plain-button focusable"
          :aria-label="`Rename ${team.name}`"
          type="button"
          @click="hand.type(team.id)"
          @pointerdown="emit('lift', $event)"
        >
          <i class="hash" aria-hidden="true">#</i>
          <span class="words">{{ team.name }}</span>
        </button>
      </Tooltip>
      <button
        class="out plain-button focusable"
        :aria-label="`Take ${team.name} out`"
        type="button"
        @click="hand.takeOut(team.id)"
      >
        <Icon name="x" :size="14" />
      </button>
    </template>
    <span
      v-if="carried"
      class="lifted"
      aria-hidden="true"
      :data-landing="carried.isLanding"
      :style="{ '--x': `${carried.by[0]}px`, '--y': `${carried.by[1]}px` }"
    >
      <i class="hash">#</i>
      <span class="words">{{ team.name }}</span>
    </span>
  </li>
</template>

<style scoped>
.team {
  @apply relative box-border flex h-(--pill) max-w-full flex-none items-center rounded-full bg-surface-raised ink-text-body-lg text-ink transition-colors duration-quick ease-out;
}

.team:hover,
.team:has(:focus-visible) {
  @apply bg-line;
}

.name {
  @apply flex h-(--pill) min-w-0 flex-1 touch-none items-center gap-2 rounded-full border-0 bg-transparent px-4 text-inherit select-none;
}

.hash {
  @apply flex-none text-ink-tertiary not-italic;
}

.words {
  @apply truncate;
}

.out {
  @apply grid h-(--pill) w-0 flex-none place-items-center overflow-hidden rounded-full border-0 bg-transparent p-0 text-ink-secondary opacity-0 transition-[width,margin,opacity,color] duration-quick ease-out;
}

.team:hover .out,
.team:has(:focus-visible) .out {
  @apply -ml-3 w-8 opacity-100;
}

.out:hover {
  @apply text-ink;
}

.team[data-typing="true"] {
  @apply bg-surface ring-2 ring-ink ring-inset;
}

.field {
  @apply field-sizing-content max-w-full min-w-6 border-0 bg-transparent p-0 text-ink outline-none select-text;
}

.team[data-carried="true"] {
  @apply z-1 bg-transparent;
}

.team[data-carried="true"] .name {
  @apply cursor-grabbing opacity-0;
}

.team[data-carried="true"] .out {
  @apply ml-0 w-0 opacity-0;
}

.lifted {
  @apply pointer-events-none absolute top-0 left-0 box-border flex h-(--pill) w-full translate-x-(--x) translate-y-(--y) -rotate-3 items-center gap-2 rounded-full bg-line px-4 shadow-float;
}

.lifted[data-landing="true"] {
  @apply rotate-0 bg-surface-raised transition-[translate,rotate,background-color] duration-base ease-out;
}
</style>
