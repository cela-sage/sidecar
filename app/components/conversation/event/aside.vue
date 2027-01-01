<script lang="ts">
import { AgentAvatar, Icon } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import type { Cast } from "~/utils/channel/cast";
import type { Aside } from "~/utils/conversation/aside";
import type { Channel } from "~~/shared/types/channel";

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

const talked = computed(() => {
  if (aside.kind !== "talk") return "";
  const { name } = talker.value;
  if (aside.verdict) return `You said ${aside.verdict}`;
  if (aside.isAnswer) return `You answered ${name}`;
  const others = speakers.value.length ? speakers.value.map(({ name }) => name) : ["Someone"];
  return `${andList([...others, name])} talked`;
});
const place = computed(() => (aside.kind === "talk" ? Tasks.nameOf(sidecar.catalogue, aside.slug).name : ""));
const routine = computed(() => Asides.routineOf(aside));
const wrote = computed(() => {
  if (aside.kind !== "notes") return "";
  if (aside.routine) return `${aside.routine.when} · ${aside.routine.title}`;
  const [speaker] = speakers.value;
  const by = speaker ? speaker.name : aside.by;
  const many = aside.notes.length > 1 ? `${aside.notes.length} notes` : "a note";
  return by ? `${by} left ${talker.value.name} ${many}` : `${talker.value.name} got ${many}`;
});

const press = (): void => {
  if (aside.kind === "talk") channel.land({ slug: aside.slug, ...filled({ thread: aside.thread }) });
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
  <ConversationEvent :at="at" @press="press">
    <template v-if="routine || faces.length" #lead>
      <Icon v-if="routine" name="clock" />
      <span v-if="faces.length" class="faces">
        <AgentAvatar v-for="one in faces" :key="one.key" :animated="false" :size="20" v-bind="agentOf(one)" />
      </span>
    </template>
    {{ aside.kind === "talk" ? `${talked} in # ${place}` : wrote }}
    <template v-if="aside.kind === 'notes'" #opened>
      <template v-for="(note, nth) in aside.notes" :key="nth">
        <MarkdownMessage :cast="cast" :conversation="conversation" :value="note.words" />
        <MarkdownMediaSet v-if="note.paths.length" :conversation="conversation" :paths="note.paths.join('\n')" />
        <MarkdownPage v-for="path in note.pages" :key="path" :conversation="conversation" :path="path" />
      </template>
    </template>
  </ConversationEvent>
</template>

<style scoped>
.faces {
  @apply flex flex-none gap-0.5;
}
</style>
