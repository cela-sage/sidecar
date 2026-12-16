<script lang="ts">
import { roleOf } from "~/components/channel/face.vue";
import type { TaskMeta } from "~/utils/tasks";
import type { Channel, ChannelPost } from "~~/shared/types/channel";

const known = new Map<string, Channel>();
</script>

<script lang="ts" setup>
const { meta } = defineProps<{ meta: TaskMeta }>();

const KIND_LINE = { team: "team channel", domain: "domain channel", other: "channel" } as const;
const FACES_MAX = 6;

const sc = useSidecar();
const task = $task();
const channel = $channel();
const room = ref(known.get(meta.slug));

onMounted(async () => {
  const got = await channel.read(meta.slug).catch(() => undefined);
  if (!got) return;
  known.set(meta.slug, got);
  room.value = got;
});

const cast = computed(() => room.value && ChannelCast.castOf(room.value, sc.sessions.value));
const crew = computed(() => {
  const all = cast.value;
  if (!all || !room.value) return [];
  return room.value.members.map((one) => ChannelCast.speaker(all, one.key)).sort(ChannelCast.byName);
});
const faces = computed(() =>
  crew.value.flatMap((one) => (one.face ? [{ ...one, icon: one.face.icon }] : [])).slice(0, FACES_MAX),
);
const newest = computed((): ChannelPost | undefined => {
  if (!room.value) return undefined;
  const { lines, threads } = room.value;
  return [...lines, ...Object.values(threads).flat()]
    .filter((one): one is ChannelPost => one.kind === "post")
    .toSorted((a, b) => a.at.localeCompare(b.at))
    .at(-1);
});
const author = computed(() =>
  newest.value && cast.value ? ChannelCast.speaker(cast.value, newest.value.by).name : "",
);

const where = computed(() => {
  const home = task.projects.find((one) => one.key === meta.task.project)?.name;
  const lead = Workstreams.isDomain(meta.task) ? undefined : Tasks.domainOf(sc.catalogue.value, meta)?.title;
  const kind = KIND_LINE[ChannelMembers.kindOf(sc.catalogue.value, meta.slug)];
  return [home, lead, kind].filter(Boolean).join(" · ");
});
</script>

<template>
  <span class="card" role="group" :aria-label="`#${meta.slug}`">
    <span class="head">
      <span class="tile" aria-hidden="true">#</span>
      <span class="title">{{ meta.title || deslug(meta.slug) }}</span>
    </span>
    <span v-if="meta.description" class="about">{{ meta.description }}</span>
    <span v-if="crew.length" class="crew">
      <span v-if="faces.length" class="faces">
        <OrgAgentIcon
          v-for="one in faces"
          :key="one.key"
          class="face"
          :icon="one.icon"
          is-stacked
          :name="one.name"
          :role="roleOf(one)"
          :size="18"
        />
      </span>
      <span class="count">{{ plural(crew.length, "member") }}</span>
    </span>
    <span v-if="newest" class="post">
      <span class="who">
        <span class="author">{{ author }}</span>
        <span class="when">{{ When.stamp(newest.at) }}</span>
      </span>
      <span class="said">{{ Plain.of(newest.text) }}</span>
    </span>
    <span class="meta mono-meta">{{ where }}</span>
  </span>
</template>

<style scoped>
.card {
  @apply flex w-75 flex-col items-start gap-2 rounded-lg border border-line bg-surface-raised px-3.5 py-3 text-left shadow-float;
}

.head,
.crew {
  @apply flex w-full min-w-0 items-center gap-2;
}

.tile {
  @apply inline-flex size-5 flex-none items-center justify-center rounded-xs bg-surface ink-text-meta font-medium text-ink-secondary;
}

.title {
  @apply min-w-0 flex-1 truncate ink-text-caption font-medium text-ink;
}

.about {
  @apply line-clamp-2 ink-text-caption leading-snug text-ink;
}

.faces {
  @apply inline-flex items-center;
}

.face + .face {
  @apply -ml-1;
}

.count {
  @apply ink-text-meta text-ink-secondary;
}

.post {
  @apply flex w-full flex-col gap-px rounded-md bg-surface px-2.25 py-1.75 ink-text-caption leading-snug;
}

.who {
  @apply flex items-baseline gap-1.5;
}

.author {
  @apply font-medium text-ink;
}

.when {
  @apply ink-text-meta text-ink-tertiary;
}

.said {
  @apply line-clamp-2 text-ink-secondary;
}

.meta {
  @apply w-full truncate text-ink-secondary normal-case;
}
</style>
