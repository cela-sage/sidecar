<script lang="ts" setup>
import { Tag, Tooltip } from "@cela/design";

const { agent, channel, commit, file, page, ticket } = defineProps<{
  agent?: string;
  channel?: string;
  commit?: string;
  file?: string;
  page?: string;
  ticket?: string;
}>();

const sidecar = $sidecar();
const names = $names();
const tree = useOrgTree();
const links = useLinks();

const key = computed(() => (agent ? Org.keyOf(tree.value, agent) : undefined));
const gone = computed(() => (agent && !key.value ? names.of(agent) : undefined));
const pageMeta = computed(() => sidecar.metaOf(page));
const written = computed(() => agent ?? channel ?? commit ?? file ?? page ?? ticket);
</script>

<template>
  <MentionTicket v-if="ticket" :slug="ticket">
    <slot>{{ ticket }}</slot>
  </MentionTicket>
  <MarkdownConversation v-else-if="key" :conversation="key">
    <slot>{{ agent }}</slot>
  </MarkdownConversation>
  <template v-else-if="gone">{{ gone }}</template>
  <MarkdownChannel v-else-if="channel" :slug="channel">
    <slot>#{{ channel }}</slot>
  </MarkdownChannel>
  <MarkdownFile v-else-if="file" :path="file">
    <slot>{{ file }}</slot>
  </MarkdownFile>
  <Tooltip v-else-if="pageMeta" :label="pageMeta.path">
    <Tag kind="page" @click="links.open(pageMeta.path)">{{ cutAtWord(pageMeta.title) }}</Tag>
  </Tooltip>
  <Tag v-else-if="commit" kind="commit">{{ commit.slice(0, 8) }}</Tag>
  <slot v-else>{{ written }}</slot>
</template>
