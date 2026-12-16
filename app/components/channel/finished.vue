<script lang="ts" setup>
import { Button, ErrorLine, Icon, Tooltip } from "@cela/design";
import type { OpenWork } from "~~/shared/types/channel";
import type { PostItem } from "~/utils/channel-view";

const GOES = ["IC", "SL"];

const { item } = defineProps<{ item: PostItem }>();

const channel = $channel();
const nav = $nav();
const offline = $offline();
const failure = ref<string>();
const placeFailure = async (pending: Promise<string | undefined>): Promise<void> => {
  failure.value = undefined;
  failure.value = await pending;
};

const key = computed(() => item.speaker.key);
const slug = computed(() => channel.room?.slug ?? "");
const isOffline = computed(() => item.speaker.presence === "offline");
const isOnline = computed(() => item.speaker.presence === "online");
const isGoing = computed(() => item.isLastReport && offline.states.going.includes(key.value) && isOnline.value);
const isHeld = computed(() => item.isLastReport && offline.states.held.includes(key.value));
const open = computed(() => (item.isLastReport ? (offline.states.refused[key.value] ?? []) : []));
const stays = computed(() => (item.isLastReport ? offline.states.kept[key.value] : undefined));
const hasCheck = computed(() => item.reactions.some((one) => one.emoji === "✅" && one.own));
const canPress = computed(
  () =>
    item.isLastReport &&
    isOnline.value &&
    item.speaker.kind !== "you" &&
    GOES.includes(item.speaker.role ?? "") &&
    !isGoing.value &&
    !isHeld.value &&
    !!channel.room &&
    !channel.room.archived,
);

const title = computed(() => {
  if (isOffline.value) return "Finished and Offline";
  if (isHeld.value) return "Goes offline when its terminal closes";
  if (isGoing.value) return `Going offline. ${item.speaker.name} is reading your confirmation`;
  if (stays.value) return `${item.speaker.name} stays online. ${stays.value}`;
  if (open.value.length) return `${item.speaker.name} stays online, and nothing was stopped`;
  return "Finished";
});

const openIt = (one: OpenWork): void => {
  if (one.opens === "post" && one.ref) channel.jump(one.ref);
  else nav.go({ kind: "conversation", key: key.value });
};

onMounted(() => {
  if (item.isLastReport && slug.value) void offline.sync(slug.value);
});

watch(hasCheck, (on) => {
  if (on && slug.value) void offline.sync(slug.value);
});
</script>

<template>
  <div class="finished" data-region="channel-finished" :data-state="isOffline ? 'offline' : isGoing ? 'going' : 'rest'">
    <p class="line">
      <Icon name="circleCheck" :size="12" />
      <span class="title">{{ title }}</span>
      <Tooltip
        v-if="canPress"
        label="Takes it offline once nothing is open on it, and it hears your confirmation as its last turn"
      >
        <Button size="sm" variant="secondary" @click="placeFailure(offline.press(slug, key))">Take offline</Button>
      </Tooltip>
      <Tooltip v-if="isHeld" label="Leaves it online, and its terminal stays as it is">
        <Button size="sm" variant="secondary" @click="placeFailure(offline.keepOnline(slug, key))">Keep online</Button>
      </Tooltip>
    </p>
    <ul v-if="open.length" class="open" aria-label="What is still open">
      <li v-for="(one, at) in open" :key="at" class="one">
        <span class="what">{{ one.what }}</span>
        <button class="go plain-button focusable" type="button" @click="openIt(one)">Open</button>
      </li>
    </ul>
    <ErrorLine v-if="failure" class="failed" :text="failure" />
  </div>
</template>

<style scoped>
.failed {
  @apply mt-2;
}

.finished {
  @apply flex flex-col gap-1 pt-1;
}

.line {
  @apply m-0 flex items-center gap-1.5 ink-text-caption text-ink-secondary;
}

.title {
  @apply min-w-0 flex-1 truncate;
}

.finished[data-state="going"] .title {
  @apply text-ink;
}

.open {
  @apply m-0 flex list-none flex-col gap-0.5 rounded-md bg-surface px-2.5 py-1.5;
}

.one {
  @apply flex items-center gap-2 ink-text-caption;
}

.what {
  @apply min-w-0 flex-1 wrap-anywhere text-ink;
}

.go {
  @apply flex-none border-0 bg-transparent p-0 ink-text-caption-strong text-ink hover:underline;
}
</style>
