<script lang="ts">
import { AgentAvatar, Icon, Tooltip } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import type { Cast, Speaker } from "~/utils/channel/cast";
import type { Aside } from "~/utils/conversation/aside";
import type { Channel } from "~~/shared/types/channel";

// An agent let go lives on only in its channel's removed list, so each channel is read once for all its lines.
const rooms = new Map<string, Promise<Channel | undefined>>();
</script>

<script lang="ts" setup>
const FACES = 3;

const { aside, at, cast, conversation } = defineProps<{
  aside: Aside;
  at: number;
  cast: Cast;
  conversation: string;
}>();

const sidecar = $sidecar();
const channel = $channel();
const talker = useTalker(() => conversation);
const room = shallowRef<Channel>();
const isOpen = ref(false);

const self = computed(() => cast.get(conversation));
const keys = computed(() => {
  if (aside.kind === "talk") return aside.who;
  return aside.key ? [aside.key] : [];
});
const speakers = computed(() => {
  const gone = room.value && ChannelCast.castOf(room.value, sidecar.sessions);
  return keys.value.flatMap((key) => cast.get(key) ?? gone?.get(key) ?? []);
});
const faces = computed(() =>
  [...speakers.value, ...(aside.kind === "talk" && self.value ? [self.value] : [])]
    .filter((one) => one.kind !== "you")
    .slice(0, FACES),
);

const calledOf = ({ kind, name }: Speaker): string => (kind === "assistant" ? ROLE_NAME.EA : name);

const talked = computed(() => {
  if (aside.kind !== "talk") return "";
  const { name } = talker.value;
  if (aside.verdict) return `You said ${aside.verdict}`;
  if (aside.isAnswer) return `You answered ${name}`;
  const others = speakers.value.length ? speakers.value.map(calledOf) : ["Someone"];
  return `${andList([...others, name])} talked`;
});
const place = computed(() => (aside.kind === "talk" ? Tasks.nameOf(sidecar.catalogue, aside.slug).name : ""));
const wrote = computed(() => {
  if (aside.kind !== "notes") return "";
  const [speaker] = speakers.value;
  const by = speaker ? calledOf(speaker) : aside.by;
  const many = aside.notes.length > 1 ? `${aside.notes.length} notes` : "a note";
  return by ? `${by} left ${talker.value.name} ${many}` : `${talker.value.name} got ${many}`;
});

const press = (): void => {
  if (aside.kind === "notes") isOpen.value = !isOpen.value;
  else channel.land({ slug: aside.slug, ...filled({ thread: aside.thread }) });
};

const readRoom = async (slug: string): Promise<void> => {
  const read = rooms.get(slug) ?? channel.read(slug).catch(() => undefined);
  rooms.set(slug, read);
  room.value = await read;
};

watchEffect(() => {
  if (aside.kind === "talk" && !room.value && aside.who.some((key) => !cast.has(key))) void readRoom(aside.slug);
});
</script>

<template>
  <div class="aside" :data-open="isOpen">
    <Tooltip :label="When.stamp(at)">
      <button
        class="line plain-button focusable"
        type="button"
        :aria-expanded="aside.kind === 'notes' ? isOpen : undefined"
        @click="press"
      >
        <span v-if="faces.length" class="faces">
          <AgentAvatar v-for="one in faces" :key="one.key" :animated="false" :size="20" v-bind="agentOf(one)" />
        </span>
        <span v-if="aside.kind === 'talk'" class="words">{{ talked }} in # {{ place }}</span>
        <span v-else class="words">{{ wrote }}</span>
        <Icon class="arrow" :name="aside.kind === 'talk' ? 'chevronRight' : 'chevronDown'" :size="14" />
      </button>
    </Tooltip>
    <Transition name="ink-fold">
      <div v-if="isOpen && aside.kind === 'notes'" class="ink-fold opened">
        <div class="ink-fold__body">
          <div class="notes">
            <template v-for="(note, nth) in aside.notes" :key="nth">
              <MarkdownMessage :cast="cast" :conversation="conversation" :value="note.words" />
              <MarkdownMediaSet v-if="note.paths.length" :conversation="conversation" :paths="note.paths.join('\n')" />
              <MarkdownPage v-for="path in note.pages" :key="path" :conversation="conversation" :path="path" />
            </template>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.aside {
  @apply flex w-full min-w-0 flex-col items-center;
}

.opened {
  @apply w-full max-w-130;
}

.line {
  @apply flex h-9 max-w-full min-w-0 items-center gap-2 rounded-full border-0 bg-transparent px-3 ink-text-small text-ink-secondary transition-colors duration-quick ease-out hover:bg-surface-raised hover:text-ink;
}

.faces {
  @apply flex flex-none gap-0.5;
}

.words {
  @apply min-w-0 truncate;
}

.arrow {
  @apply flex-none text-ink-tertiary transition-transform duration-slow ease-out;
}

.aside[data-open="true"] .arrow {
  @apply rotate-180;
}

.notes {
  @apply mt-1.5 flex min-w-0 flex-col gap-3 rounded-xl bg-surface-raised px-3.5 py-3 ink-text-small text-pretty text-ink-secondary [--ink-fill:var(--surface)];
}
</style>
