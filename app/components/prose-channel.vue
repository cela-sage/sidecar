<script lang="ts" setup>
import { Tag } from "@cela/design";
import { peekBelow } from "~/components/conversation/peek.vue";

const { slug } = defineProps<{ slug: string }>();

const sc = useSidecar();
const channel = $channel();
const ticket = $ticket();

const meta = computed(() => Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === slug));

const { at, close, enter, hold, leave } = useHoverCard({ place: peekBelow });

const open = (): void => {
  close();
  channel.land({ slug });
};
</script>

<template>
  <MentionTicket v-if="ticket.isTicket(slug)" :slug="slug"><slot /></MentionTicket>
  <Tag
    v-else-if="meta"
    :aria-label="`Open #${slug}`"
    kind="channel"
    @click="open"
    @mouseenter="enter"
    @mouseleave="leave"
  >
    {{ slug }}
    <OrgFloat :at="at" @hold="hold" @leave="leave">
      <ChannelCard :meta="meta" />
    </OrgFloat>
  </Tag>
  <template v-else><slot /></template>
</template>
