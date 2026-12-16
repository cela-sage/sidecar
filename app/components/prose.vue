<script lang="ts">
import { Table } from "@cela/design";
import type { MarkdownDocument as Tree } from "comark";
import type { Component } from "vue";
import { type InkWritten, MarkdownTree } from "~~/shared/utils/markdown/index.ts";
import { PressCards, PressGates } from "~~/shared/utils/press/index.ts";
import type { Cast } from "~/utils/channel-cast";
import { TicketRefs } from "~/utils/ticket/refs";
import MarkdownCheck from "./markdown/check.vue";
import ProseCode from "./prose-code.vue";
import ProseCommand from "./prose-command.vue";
import ProseLine from "./prose-line.vue";
import ProseLink from "./prose-link.vue";
import ProseMediaRef from "./prose-media-ref.vue";
import ProseMediaSet from "./prose-media-set.vue";
import ProseMention from "./prose-mention.vue";
import ProsePage from "./prose-page.vue";
import MarkdownCardAgent from "./markdown/card/agent.vue";
import MarkdownCardBrief from "./markdown/card/brief.vue";
import MarkdownCardFiles from "./markdown/card/files.vue";
import MarkdownCardTerminal from "./markdown/card/terminal.vue";
import MarkdownCardTicket from "./markdown/card/ticket.vue";
import MarkdownCardTimeline from "./markdown/card/timeline.vue";
import MarkdownCardTool from "./markdown/card/tool.vue";
import MarkdownInlineBadge from "./markdown/inline/badge.vue";
import MarkdownInlineCommand from "./markdown/inline/command.vue";
import MarkdownInlineKey from "./markdown/inline/key.vue";
import MarkdownInlineState from "./markdown/inline/state.vue";
import MarkdownInlineTone from "./markdown/inline/tone.vue";
import MarkdownTag from "./markdown/tag.vue";
import MarkdownTextCallout from "./markdown/text/callout.vue";
import MarkdownTextColumn from "./markdown/text/column.vue";
import MarkdownTextColumns from "./markdown/text/columns.vue";
import MarkdownTextToggle from "./markdown/text/toggle.vue";
import MarkdownWritten from "./markdown/written.vue";
import PressAction from "./press/action.vue";
import PressAsk from "./press/ask.vue";
import PressQuestion from "./press/question.vue";
import PressRoute from "./press/route.vue";
import PressRow from "./press/row.vue";

const INK = {
  action: PressRow,
  ask: PressAsk,
  question: PressQuestion,
  route: PressRow,
  "route-ask": PressRoute,
  "ticket-action": PressAction,
  agent: MarkdownCardAgent,
  badge: MarkdownInlineBadge,
  brief: MarkdownCardBrief,
  callout: MarkdownTextCallout,
  column: MarkdownTextColumn,
  columns: MarkdownTextColumns,
  command: MarkdownInlineCommand,
  files: MarkdownCardFiles,
  key: MarkdownInlineKey,
  state: MarkdownInlineState,
  tag: MarkdownTag,
  terminal: MarkdownCardTerminal,
  ticket: MarkdownCardTicket,
  timeline: MarkdownCardTimeline,
  toggle: MarkdownTextToggle,
  tone: MarkdownInlineTone,
  tool: MarkdownCardTool,
} satisfies Record<InkWritten, Component>;

const COMPONENTS = {
  ...INK,
  a: ProseLink,
  [MarkdownTree.WRITTEN]: MarkdownWritten,
  "command-ref": ProseCommand,
  input: MarkdownCheck,
  "line-ref": ProseLine,
  "media-ref": ProseMediaRef,
  "media-set": ProseMediaSet,
  "mention-ref": ProseMention,
  "page-frame": ProsePage,
  pre: ProseCode,
  table: Table,
};
</script>

<script lang="ts" setup>
const {
  canRun = false,
  cast,
  conversation,
  filesOf,
  isFramed = false,
  lineRefsOf,
  turn,
  value,
} = defineProps<{
  canRun?: boolean;
  cast?: Cast;
  conversation?: string;
  filesOf?: string;
  isFramed?: boolean;
  lineRefsOf?: string;
  turn?: string;
  value: string;
}>();

const tree = shallowRef<Tree>();
const sc = useSidecar();
const org = useOrgTree();
const titles = computed(() => (conversation ? Org.titles(org.value) : undefined));
// The tree changes with every status dot, and only a change to this list is worth parsing a reply again.
const known = computed(() => JSON.stringify([...(titles.value ?? [])]));
const framed = isFramed || !!conversation;
const files = filesOf ?? conversation;
const pages = computed(() => (framed ? ProseTree.pagesOf(sc.catalogue.value) : []));
const pageSlugs = computed(() => pages.value.map((meta) => meta.slug).join("\n"));
const ticketIds = computed(() => TicketRefs.idsOf(sc.catalogue.value));
const ticketKnown = computed(() => [...ticketIds.value].sort().join("\n"));
const seat = computed(() => (canRun ? sc.sessions.value.find((one) => one.key === conversation)?.seat : undefined));
const writer = computed(() => seat.value?.role);

if (conversation) provide(ProseKeys.conversation, conversation);
provide(ProseKeys.canRun, canRun);
if (files) provide(ProseKeys.files, files);
if (cast)
  provide(
    ProseKeys.cast,
    computed<Cast>(() => cast ?? new Map()),
  );
provide(ProseKeys.framed, framed);
provide(
  ProseKeys.reply,
  computed(() => (canRun && conversation && turn ? { conversation, turn } : undefined)),
);

watch(
  [() => value, known, pageSlugs, ticketKnown, writer, sc.ready],
  async ([next]) => {
    const hidden = MentionRefs.hide(next);
    const parsed = await ProseTree.parse(hidden.text);
    if (next !== value) return;
    const world = { catalogue: sc.catalogue.value, sessions: sc.sessions.value };
    const gated = canRun ? PressGates.gate(parsed.nodes, PressWorlds.seatsOf(world, seat.value)) : parsed.nodes;
    const checked = MarkdownTree.check(gated, canRun ? { gate: true, writer: writer.value } : {});
    const carded = PressCards.withCards(checked, { isSeated: sc.ready.value });
    const marked = MentionRefs.withMentions(carded, { hidden, withHandles: !!cast });
    const paged = ProseTree.withPages(ConversationRefs.withRefs(marked, titles.value), pages.value);
    const media = files ? MediaRefs.withMedia(paged) : paged;
    const referenced = conversation ? FileRefs.withRefs(media) : media;
    const nodes = canRun ? SuggestedCommand.withRefs(referenced) : referenced;
    const lined = lineRefsOf ? SideQuestion.withLineRefs(nodes, lineRefsOf) : nodes;
    tree.value = { ...parsed, nodes: TicketRefs.withRefs(ChannelRefs.withRefs(lined), ticketIds.value) };
  },
  { immediate: true },
);
</script>

<template>
  <div class="prose">
    <MarkdownDocument v-if="tree" :components="COMPONENTS" :value="tree" />
    <p v-else class="raw">{{ value }}</p>
  </div>
</template>

<style scoped>
.prose {
  @apply min-w-0 ink-text-body wrap-anywhere;
}

.raw {
  @apply m-0 whitespace-pre-wrap;
}

.prose :deep(.comark-content > :first-child) {
  @apply mt-0;
}

.prose :deep(.comark-content > :last-child) {
  @apply mb-0;
}

/* The terminal leaves one blank line between blocks, and 1lh is exactly that at any body size. */
.prose :deep(p:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(ul:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(ol:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(pre:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(blockquote:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(.ink-table) {
  @apply mx-0 mt-0 mb-[1lh];
}

.prose :deep(li > ul:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(li > ol:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply mb-0;
}

.prose :deep(h1:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(h2:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(h3:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(h4:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(h5:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(h6:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply mx-0 mt-3 mb-1.5 ink-text-body-strong leading-snug font-medium;
}

.prose :deep(h1:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply ink-text-heading;
}

.prose :deep(h2:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply ink-text-subheading font-medium;
}

.prose :deep(ul:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(ol:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply pl-4.5;
}

.prose :deep(ul:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply list-disc;
}

.prose :deep(ol:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply list-decimal;
}

.prose :deep(li:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply mx-0 mt-0 mb-0.75;
}

.prose :deep(li > p:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply m-0;
}

.prose :deep(.contains-task-list) {
  @apply list-none pl-0.5;
}

.prose :deep(.task-list-item-checkbox) {
  @apply pointer-events-none mr-1.5 align-[-3px];
}

/* A link skips Ink parts but not a Popover's trigger, which wraps a link that opens a hover card. */
.prose :deep(a:not(:where([class*="ink-"], .prose [class*="ink-"]:not(.ink-popover__trigger) *))) {
  @apply text-ink underline underline-offset-2;
}

.prose :deep(a:hover:not(:where([class*="ink-"], .prose [class*="ink-"]:not(.ink-popover__trigger) *))) {
  @apply decoration-2;
}

.prose :deep(code:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply ink-text-caption font-mono text-ink;
}

/* The bubble is width-capped, so a long line scrolls inside the block's padding, in MarkdownScroll, or it drags the layout wider. */
.prose :deep(pre:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply max-w-full rounded-lg border border-line bg-surface px-2.5 py-2;
}

.prose :deep(pre code:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply whitespace-pre text-inherit;
}

.prose :deep(blockquote:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply rounded-r-sm border-l-3 border-l-line-strong bg-surface-raised px-3 py-1.5 ink-text-caption leading-normal text-ink-secondary;
}

.prose :deep(blockquote > :last-child:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply mb-0;
}

.prose :deep(hr:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply mx-0 my-3 border-0 border-t border-t-line;
}

.prose :deep(img:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply max-w-full rounded-lg;
}

.prose :deep(.media-set) {
  @apply mt-2.5 mb-3;
}
</style>
