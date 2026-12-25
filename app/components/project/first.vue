<script lang="ts" setup>
import { AgentAvatar, Button, ErrorLine, Film } from "@cela/design";
import { firstRun, type FirstRun } from "@cela/design/film";

const { dropping } = defineProps<{ dropping: number }>();
const emit = defineEmits<{ choose: [] }>();

const flow = $projectFlow();
const setup = $setup();
const canPick = ShellPicks.canPick();
// It plays once, so coming back finds its last picture.
const clock = flow.isFirstSeen ? { clock: "frame" as const, now: 60 } : {};

const people = (names: string): { name: string }[] => names.split(" ").map((name) => ({ name }));
const SAMPLE: FirstRun = {
  domains: [
    { members: people("Yan Vic Lia"), name: "Product", who: { name: "Jude", rank: "lead" } },
    { members: people("Mara Rhea Hugo"), name: "Engineering", who: { name: "Kaz", rank: "lead" } },
    { members: people("Elio Milo"), name: "Design", who: { name: "Quin", rank: "lead" } },
    { members: people("Dani Ona Yara"), name: "Growth", who: { name: "Oona", rank: "lead" } },
  ],
  folders: ["notes", "app", "api", "design", "site", "docs", "brand"],
};

const play = (root: HTMLElement): ReturnType<typeof firstRun> => firstRun(root, SAMPLE);
</script>

<template>
  <Film
    class="first"
    aria-label="Your first project"
    :make="play"
    role="region"
    v-bind="clock"
    @end="flow.isFirstSeen = true"
  >
    <div class="face" data-film="face" data-space="chief" data-space-move="carry">
      <AgentAvatar follow="pointer" :size="160" v-bind="faceOf({ name: 'Chief of Staff', role: 'EA' })" />
    </div>
    <div class="name" data-film="name">Sidecar</div>
    <h1 class="title" data-film="title">Folders in, an organization out.</h1>
    <p class="lead" data-film="lead">
      Pick the folders of one project, Sidecar reads them and proposes how the work divides.
    </p>
    <div class="go" data-film="go">
      <ProjectPickGate is-labelled>
        <Button
          :disabled="!canPick"
          data-space="folders"
          :kbd="setup.isNeeded ? '↵' : '⌘O'"
          variant="primary"
          @click="emit('choose')"
        >
          <template v-if="dropping">Drop to add {{ plural(dropping, "folder") }}</template>
          <template v-else-if="!canPick">{{ ShellPicks.staleFor("folders") }}</template>
          <template v-else>{{ setup.isNeeded ? "Get started" : "Choose folders" }}</template>
        </Button>
      </ProjectPickGate>
    </div>
    <ErrorLine v-if="flow.isDropRefused" class="refused" :text="flow.staleTip('folders')" />
  </Film>
</template>

<style scoped>
.first {
  @apply relative flex size-full flex-col items-center justify-center pb-6 text-center;
}

.face {
  @apply size-40 leading-none;
}

.name {
  @apply mt-6 ink-text-display font-medium;
}

.title {
  @apply mt-12 mb-0 ink-text-display-xl font-medium whitespace-nowrap;
  font-size: min(72px, 6.6vw);
}

.lead {
  @apply mt-5 mb-0 max-w-160 text-xl leading-7 text-balance text-ink-secondary;
}

.go {
  @apply mt-8;
}

.refused {
  @apply absolute bottom-10;
}
</style>
