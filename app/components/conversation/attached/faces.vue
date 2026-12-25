<script lang="ts" setup>
import { type Agent, AgentAvatar, Button, ErrorLine } from "@cela/design";
import type { FaceChoice, LeadDrawing } from "~~/shared/types/look";

const { agent } = defineProps<{ agent: string }>();

const SIZE = 64;

const tree = useOrgTree();
const rows = ref(1);
const { data: picks, error, refresh } = useApi(() => api.look.faces(agent, rows.value), { watch: rows });
const { run: wear } = useAction(api.look.wear);
const { run: drawMore, isPending: isAsking } = useAction(api.look.more);
useEvents().on("look.changed", () => void refresh());

const failure = ref<string>();

const who = computed(() => Org.placeOf(tree.value, agent)?.row);
const name = computed(() => who.value?.agent?.name ?? "");
const isLead = computed(() => who.value?.role === "DL");
const drawing = computed(() => picks.value?.drawing);
const isBare = computed(() => !drawing.value && !picks.value?.choices.length);
const awaited = computed(() => (drawing.value?.kind === "drawing" ? drawing.value.awaited : 0));

const faceIn = ({ look }: Pick<FaceChoice, "look">): Agent =>
  faceOf({ ...who.value?.agent, ...look, name: name.value, role: who.value?.role });
const bare = computed(() => faceIn({ look: { wear: undefined } }));

const SAYS: { [K in LeadDrawing["kind"]]: (job: Extract<LeadDrawing, { kind: K }>) => string } = {
  checking: () => "Sprout is having another look",
  drawing: () => "Sprout is drawing",
  failed: ({ failure: reason }) => `Sprout couldn't draw them. ${asSentence(reason)}`,
};
const says = <K extends LeadDrawing["kind"]>(job: Extract<LeadDrawing, { kind: K }>): string => SAYS[job.kind](job);
const line = computed(() => {
  if (drawing.value) return says(drawing.value);
  return isLead.value ? `Or tell me what ${name.value} should wear.` : "";
});
const moreLabel = computed(() => {
  if (drawing.value?.kind === "failed") return "Try again";
  return isBare.value ? "Draw four" : "Four more";
});
const isBusy = computed(() => drawing.value?.kind === "checking" || drawing.value?.kind === "drawing");

const attempt = async (ask: () => Promise<void>, what: string): Promise<void> => {
  failure.value = await failureOf(ask, (reason) => failLine(reason, what));
};

const pick = ({ id }: FaceChoice): Promise<void> => attempt(() => wear(agent, id), "The face did not change.");

const more = async (): Promise<void> => {
  if (isLead.value) await attempt(() => drawMore(agent), "Sprout did not start drawing.");
  else rows.value += 1;
};
</script>

<template>
  <section v-if="picks && who" class="card" :aria-label="`Faces for ${name}`">
    <div v-if="!isBare" class="choices" role="radiogroup" aria-label="Face" :data-worn="isLead">
      <button
        v-for="choice in picks.choices"
        :key="choice.id"
        class="choice plain-button focusable"
        role="radio"
        type="button"
        :aria-checked="choice.id === picks.on"
        :aria-label="choice.object ?? 'Another face'"
        @click="pick(choice)"
      >
        <AgentAvatar :size="SIZE" v-bind="faceIn(choice)" />
        <span v-if="choice.object" class="object">{{ capital(choice.object) }}</span>
      </button>
      <div v-for="n in awaited" :key="`awaited-${n}`" class="choice" data-awaited="true">
        <AgentAvatar asleep :size="SIZE" v-bind="bare" />
        <span class="object">drawing</span>
      </div>
    </div>
    <ErrorLine v-if="failure" :text="failure" />
    <div v-if="line || picks.before || picks.hasMore" class="foot">
      <span class="says" aria-live="polite">
        <HelperFace v-if="isBusy" :size="24" state="working" />
        {{ line }}
      </span>
      <Button v-if="picks.before" size="sm" variant="secondary" @click="pick(picks.before)">
        Keep the {{ picks.before.object }}
      </Button>
      <Button v-if="picks.hasMore" :disabled="isAsking" size="sm" variant="secondary" @click="more">
        {{ moreLabel }}
      </Button>
    </div>
  </section>
  <p v-else-if="error" class="gone">{{ failLine(error, "These faces can't be shown.") }}</p>
</template>

<style scoped>
.card {
  --ink-fill: var(--surface-raised);

  @apply box-border flex w-full flex-col gap-3 rounded-lg bg-surface p-3;
}

.choices {
  @apply grid grid-cols-4 gap-1;
}

.choice {
  @apply box-border flex h-24 min-w-0 flex-col items-center justify-center gap-2 rounded-md border-0 bg-transparent px-1 ring-ink transition-colors duration-quick ease-out ring-inset aria-checked:bg-surface-raised aria-checked:ring-2;
}

.choices[data-worn="true"] .choice {
  @apply h-32 justify-end pb-2.5;
}

@media (hover: hover) and (pointer: fine) {
  button.choice:hover {
    @apply bg-surface-raised;
  }
}

.object {
  @apply w-full truncate text-center ink-text-small text-ink-secondary;
}

.choice[aria-checked="true"] .object {
  @apply text-ink;
}

.choice[data-awaited="true"] .object {
  @apply ink-breathe;
}

.foot {
  @apply flex min-h-7 items-center gap-2;
}

.says {
  @apply flex min-w-0 flex-1 items-center gap-2 ink-text-small text-ink-secondary;
}

.gone {
  @apply state-line;
}
</style>
