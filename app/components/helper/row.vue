<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { LatestMessage } from "~~/shared/types/conversation/status";
import type { Mark } from "~/utils/org";
import { HelperSays } from "~/utils/helper/says";

const { project } = defineProps<{ project: string }>();

const sidecar = $sidecar();
const channel = $channel();
const saved = $saved();
const helpers = $helper();
const nav = $nav();
const raised = $raised();

const room = computed(() =>
  Tasks.withDomains(sidecar.catalogue).find(
    ({ task }) => Workstreams.isRoom(task) && task.project === project && !Workstreams.isArchived(task.state),
  ),
);
const slug = computed(() => room.value?.slug ?? "");
const summary = computed(() => raised.summaries[slug.value]);

const latest = computed((): LatestMessage | undefined => {
  const { said } = summary.value ?? {};
  if (!said) return undefined;
  const job = helpers.all.find(({ room: at, startedAt }) => at === slug.value && startedAt === said.at);
  return { at: Date.parse(said.at), by: said.by === "YOU" ? "you" : "agent", text: job?.title ?? said.text };
});
const mark = computed((): Mark => {
  if (helpers.all.some((one) => one.room === slug.value && helpers.isWaiting(one))) return "waits";
  if (helpers.all.some((one) => one.room === slug.value && helpers.stateOf(one) === "working")) return "working";
  const [at, since] = [summary.value?.latest?.at, saved.channel.seen[slug.value]];
  return at && since && at > since ? "unseen" : "idle";
});
</script>

<template>
  <OrgRow
    v-if="room"
    data-region="lead-room"
    is-channel
    :is-front="nav.isAt({ kind: 'channel', slug })"
    :latest="latest"
    :mark="mark"
    :name="HelperSays.ROOM"
    @open="nav.go({ kind: 'channel', slug })"
    @pointerenter="channel.warm(slug)"
  >
    <template #lead><Icon name="hash" /></template>
  </OrgRow>
</template>
