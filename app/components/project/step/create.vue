<script lang="ts" setup>
import { AgentAvatar, Button, ErrorLine, Film } from "@cela/design";
import type { Spot } from "~/composables/project";
import type { LeadStart } from "~/stores/project/creation";
import type { Size } from "~/utils/project";

const { size, spots } = defineProps<{ size: Size; spots: Record<string, Spot> }>();
const emit = defineEmits<{ open: [] }>();

const np = $newProject();
const creation = $projectCreation();
const rules = $projectRule();

const FIRST = 1.08;
const APART = 0.06;
const FLIGHT = 0.52;
const STATES: Record<LeadStart["state"], "blocked" | "idle" | "working"> = {
  failed: "blocked",
  started: "working",
  starting: "working",
  waiting: "idle",
};

const isPlaying = ref(!!spots.mark && !Motion.isReduced());
const from = isPlaying.value ? 0 : -FIRST;

const leads = computed((): LeadStart[] =>
  creation.made
    ? creation.made.leads
    : np.draft.domains.map(({ id, lead, name, note }) => ({ id, lead, note, slug: id, state: "waiting", title: name })),
);
const places = computed(() => ProjectScreens.create(size, leads.value.length));
const chief = computed(() => (leads.value.some((one) => one.state === "starting") ? "working" : "idle"));
const title = computed(() => {
  if (creation.refusal) return `${np.draft.name} is not made yet.`;
  if (!creation.isSettled) return `${np.draft.name} is starting.`;
  return `${np.draft.name} is ${creation.late.length < leads.value.length ? "running" : "set up"}.`;
});
// The same thing usually keeps every lead back, so it is said once and tried again at once.
const failure = computed(() => creation.late[0]?.failure);

const waitsFor = computed(() => (creation.isMaking ? rules.coming[0] : undefined));

const landOf = (at: number): number => from + FIRST + APART * at + FLIGHT;
const goAt = landOf(leads.value.length - 1) + 0.25;

const make = (root: HTMLElement): ReturnType<typeof ProjectFilms.create> => {
  const { mark } = ProjectScreens.name(size);
  const { chief: top, lead, leads: seats } = places.value;
  const thrown = leads.value.flatMap(({ lead: name }, at) => {
    const seat = seats[at];
    return seat ? [{ at: seat, size: lead.size, start: FIRST + APART * at, who: { name, rank: "lead" as const } }] : [];
  });
  return ProjectFilms.create(root, { chief: top, leads: thrown, mark: { ...mark, at: spots.mark?.at ?? mark.at } });
};
</script>

<template>
  <div class="screen">
    <div class="chief" :style="{ '--x': `${places.chief.at[0]}px`, '--y': `${places.chief.at[1]}px` }">
      <AgentAvatar
        data-film="Chief of Staff"
        follow="pointer"
        :size="places.chief.size"
        v-bind="faceOf({ name: 'Chief of Staff', role: 'EA', state: chief })"
      />
    </div>
    <ProjectTitle :at="from + 1.5" class="title" :style="{ '--y': `${places.top}px` }" :text="title" />
    <div role="list" aria-label="The leads">
      <div
        v-for="(one, at) in leads"
        :key="one.id"
        class="lead"
        role="listitem"
        :style="{
          '--w': `${places.lead.width}px`,
          '--x': `${places.leads[at]?.[0] ?? 0}px`,
          '--y': `${(places.leads[at]?.[1] ?? 0) - places.lead.size / 2}px`,
        }"
      >
        <AgentAvatar
          :data-film="one.lead"
          :size="places.lead.size"
          v-bind="faceOf({ name: one.lead, role: 'DL', state: STATES[one.state] })"
        />
        <b class="who ink-cue ink-in" :style="{ '--at': landOf(at) + 0.05 }">{{ one.lead }}</b>
        <span class="what ink-cue ink-in" :data-failed="one.state === 'failed'" :style="{ '--at': landOf(at) + 0.11 }">
          {{ one.state === "failed" ? "Not started" : one.title }}
        </span>
      </div>
    </div>
    <div class="go ink-cue ink-in" :style="{ '--at': goAt, '--y': `${places.button}px` }">
      <template v-if="creation.refusal">
        <ErrorLine :text="asSentence(creation.refusal)" />
        <Button variant="primary" @click="creation.create()">Try again</Button>
      </template>
      <p v-else-if="waitsFor" class="waits" role="status">Chief of Staff is writing the rules of {{ waitsFor }}</p>
      <template v-else>
        <ErrorLine v-if="failure" :text="asSentence(failure)" />
        <div class="ways">
          <Button v-if="failure" @click="creation.retry()">Try again</Button>
          <Button class="open" :disabled="!creation.isSettled" kbd="↵" variant="primary" @click="emit('open')">
            Open {{ np.draft.name }}
          </Button>
        </div>
      </template>
    </div>
    <Film v-if="isPlaying" class="film" :make="make" @end="isPlaying = false" />
  </div>
</template>

<style scoped>
.screen {
  @apply absolute inset-0;
}

.chief {
  @apply absolute top-0 left-0 translate-x-[calc(var(--x)-50%)] translate-y-[calc(var(--y)-50%)] leading-none;
}

.title {
  @apply absolute inset-x-0 top-(--y);
}

.lead {
  @apply absolute top-0 left-0 grid w-(--w) translate-x-[calc(var(--x)-50%)] translate-y-(--y) justify-items-center gap-0.5 ink-text-small;
}

.who {
  @apply mt-2 font-medium text-ink;
}

.what {
  @apply line-clamp-3 max-w-full px-1 text-center text-ink-tertiary;
}

.what[data-failed="true"] {
  @apply text-danger;
}

.go {
  @apply absolute inset-x-0 top-(--y) flex flex-col items-center gap-3;
}

.ways {
  @apply flex gap-2;
}

.waits {
  @apply m-0 breathe ink-text-body text-ink-secondary;
}

.film {
  @apply pointer-events-none absolute inset-0;
}
</style>
