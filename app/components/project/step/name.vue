<script lang="ts" setup>
import { Button, Film, Icon } from "@cela/design";
import type { Spot } from "~/composables/project";
import type { Size } from "~/utils/project";

const { size, spots } = defineProps<{ size: Size; spots: Record<string, Spot> }>();

const np = $newProject();
const flow = $projectFlow();
const rules = $projectRule();
const key = useStepKey("name");

const CHIEF = "Chief of Staff";
const NAME_PX = 40;
const BESIDE = 244;
const leads = new Set(np.draft.domains.map((one) => one.lead));
const faces = Object.entries(spots)
  .filter(([name]) => name === CHIEF || leads.has(name))
  .map(([name, spot]) => ({ ...spot, who: { name, rank: name === CHIEF ? ("chief" as const) : ("lead" as const) } }));

const isPlaying = ref(!!faces.length && !flow.isStill && !Motion.isReduced());
const landed = isPlaying.value ? 0.78 + 0.05 * (faces.length - 1) : 0.2;

const isOpen = computed(() => !!rules.open);
const held = useHeld(() => rules.open);
const places = computed(() => ProjectScreens.name(size, isOpen.value));
const opened = computed(() => ProjectScreens.name(size, true).card);
const tag = computed(() => np.draft.token.trim().toUpperCase() || "TAG");
const hint = computed(() => {
  if (np.nameClash) return `${np.nameClash.name} is a project already`;
  if (np.tokenClash) return `${np.tokenClash.name} has this tag already`;
  return `Tickets: ${tag.value}-1, ${tag.value}-2…`;
});
const name = computed({ get: () => np.draft.name, set: np.setName });
const token = computed({ get: () => np.draft.token, set: np.setToken });

// A long name is set smaller, down to half, so it stays in the card beside its mark and Rules.
const nameSize = computed(() => {
  const room = ProjectScreens.name(size).card.w - BESIDE;
  return Math.round(Math.max(NAME_PX / 2, Math.min(NAME_PX, (NAME_PX * room) / (Pen.width(name.value, NAME_PX) || 1))));
});

const make = (root: HTMLElement): ReturnType<typeof ProjectFilms.name> =>
  ProjectFilms.name(root, { faces, mark: places.value.mark });
</script>

<template>
  <div class="screen" :data-open="isOpen">
    <ProjectTitle
      :at="isPlaying ? 0.72 : 0.2"
      class="title"
      :style="{ '--y': `${ProjectScreens.name(size).top}px` }"
      text="Name it."
    />
    <div class="card" :data-space="key" :style="Chart.styleOf(places.card)">
      <div class="opens ink-cue ink-open" :style="{ '--at': landed, '--for': 0.6 }">
        <div class="ident">
          <span class="mark ink-cue ink-in" data-film="mark" :style="{ '--at': landed + 0.3 }">
            <ProjectFacePick :icon="np.draft.icon" :image="np.draft.image" :name="name" @face="np.setFace" />
          </span>
          <div class="text ink-cue ink-in" :style="{ '--at': landed + 0.2 }">
            <input
              v-model="name"
              class="name"
              aria-label="The project's name"
              placeholder="Name it"
              spellcheck="false"
              :style="{ '--size': `${nameSize}px` }"
            />
            <label class="tag">
              <span class="quiet">Tag</span>
              <input
                v-model="token"
                class="code"
                aria-label="The project's tag"
                :style="{ '--chars': Math.max(3, token.length) }"
                spellcheck="false"
              />
              <span class="quiet" :data-refused="!!np.nameClash || !!np.tokenClash" role="status">{{ hint }}</span>
            </label>
          </div>
          <span class="ink-cue ink-in" :style="{ '--at': landed + 0.4 }">
            <Button
              size="sm"
              variant="ghost"
              :aria-expanded="isOpen"
              @click="isOpen ? rules.close() : rules.showProject()"
            >
              <Icon name="scroll" />Rules
            </Button>
          </span>
        </div>
        <ProjectChartRule
          v-if="held"
          :id="held.id"
          class="rule"
          :data-folding="!isOpen"
          :inert="!isOpen"
          :label="`The rules of ${name}`"
          :style="{ '--rule-h': `${opened.h}px`, '--rule-w': `${opened.w}px` }"
        />
      </div>
    </div>
    <Film v-if="isPlaying" class="film" :make="make" @end="isPlaying = false" />
  </div>
</template>

<style scoped>
.screen {
  @apply absolute inset-0;
}

.title {
  @apply absolute inset-x-0 top-0 translate-y-(--y) transition-[translate,opacity] delay-350 duration-slow ease-out motion-reduce:transition-none;
}

.screen[data-open="true"] .title {
  @apply pointer-events-none translate-y-[calc(var(--y)---spacing(4))] opacity-0 delay-0 duration-quick;
}

.card {
  @apply absolute top-0 left-0 h-(--h) w-(--w) translate-x-(--x) translate-y-(--y) transition-[translate,width,height] duration-travel ease-in-out motion-reduce:transition-none;
}

.opens {
  @apply flex size-full flex-col overflow-hidden rounded-xl bg-surface-raised;
  --clip: inset(20px calc(100% - 100px) 20px 20px round 20px);
  --ink-fill: var(--surface);
}

.ident {
  @apply flex h-30 flex-none items-center gap-5 p-5;
}

.mark {
  --dy: 0px;
  --for: 0.15;

  @apply size-20 flex-none;
}

.text {
  @apply flex min-w-0 flex-1 flex-col gap-2;
}

.name,
.code {
  @apply min-w-0 border-0 bg-transparent p-0 text-ink caret-ink outline-none;
}

.name {
  @apply w-full truncate ink-text-display text-(length:--size) font-medium;
}

.name::placeholder {
  @apply text-ink-tertiary;
}

.tag {
  @apply flex items-baseline gap-2 ink-text-small;
}

.code {
  @apply mr-2 w-[calc(var(--chars)*1ch+var(--chars)*0.06em)] flex-none border-b border-line-strong ink-text-code tracking-wider uppercase;
}

.quiet {
  @apply truncate text-ink-tertiary;
}

.quiet[data-refused="true"] {
  @apply text-danger;
}

/* Laid out at the size it ends at, so its lines hold still while the card opens over them. */
.rule {
  @apply h-[calc(var(--rule-h)---spacing(30))] w-(--rule-w) flex-none px-3 pb-3 transition-opacity duration-base ease-out starting:opacity-0;
}

.rule[data-folding="true"] {
  @apply opacity-0 duration-travel;
}

.film {
  @apply pointer-events-none absolute inset-0;
}
</style>
