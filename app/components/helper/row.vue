<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { LatestMessage } from "~~/shared/types/conversation/status";
import type { Mark } from "~/utils/org";

const { project } = defineProps<{ project: string }>();

const sc = useSidecar();
const channel = $channel();
const helpers = $helper();
const nav = $nav();
const raised = $raised();

const room = computed(() =>
  Tasks.withDomains(sc.catalogue.value).find(
    ({ task }) => Workstreams.isRoom(task) && task.project === project && !Workstreams.isArchived(task.state),
  ),
);
const slug = computed(() => room.value?.slug ?? "");
const summary = computed(() => raised.summaries[slug.value]);

const latest = computed((): LatestMessage | undefined => {
  const { said } = summary.value ?? {};
  return said && { at: Date.parse(said.at), by: said.by === "YOU" ? "you" : "agent", text: said.text };
});
const mark = computed((): Mark => {
  if (helpers.all.some((one) => one.room === slug.value && helpers.isWaiting(one))) return "waits";
  const [at, since] = [summary.value?.latest?.at, channel.seen[slug.value]];
  return at && since && at > since ? "unseen" : "idle";
});
</script>

<template>
  <OrgRow
    v-if="room"
    data-region="chief-room"
    is-channel
    :is-front="nav.isAt({ kind: 'channel', slug })"
    :latest="latest"
    :mark="mark"
    :name="room.title"
    @open="nav.go({ kind: 'channel', slug })"
    @pointerenter="channel.warm(slug)"
  >
    <template #lead><Icon name="hash" /></template>
  </OrgRow>
</template>
