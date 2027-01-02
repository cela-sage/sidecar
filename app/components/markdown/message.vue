<script lang="ts" setup>
import type { MarkdownDocument as Tree, Node } from "comark";
import { MarkdownTree } from "~~/shared/utils/markdown/index.ts";
import { PressCards, PressGates } from "~~/shared/utils/press/index.ts";
import type { Cast } from "~/utils/channel/cast";
import type { ProseReply, ProseWritten } from "~/utils/markdown/keys";
import { TicketRefs } from "~/utils/ticket/refs";
import { ProseParts } from "~/utils/markdown/parts";

const {
  above = "",
  cast,
  conversation,
  filesOf,
  images,
  isFramed = false,
  isTyped = false,
  piece,
  post,
  shown,
  turn,
  value,
} = defineProps<ProseWritten & { isFramed?: boolean; piece?: "attached" | "log" | "words" }>();

const isLog = piece === "log";
const isWords = isLog || piece === "words";
const linesOf = inject(ProseKeys.linesOf, undefined);
const tree = shallowRef<Tree>();
const drawn = computed(() => tree.value && { ...tree.value, nodes: tree.value.nodes.slice(0, shown) });
const sidecar = $sidecar();
const org = useOrgTree();
const titles = computed(() => (conversation ? Org.titles(org.value) : undefined));
// The tree changes with every status dot, and only a change to this list is worth parsing a reply again.
const known = computed(() => JSON.stringify([...(titles.value ?? [])]));
const framed = isFramed || !!conversation;
const files = filesOf ?? conversation;
const pages = computed(() => (framed && !piece ? ProseTree.pagesOf(sidecar.catalogue) : []));
const pageSlugs = computed(() => pages.value.map((meta) => meta.slug).join("\n"));
const ticketIds = computed(() => TicketRefs.idsOf(sidecar.catalogue));
const ticketKnown = computed(() => [...ticketIds.value].sort().join("\n"));
const reply = computed((): ProseReply | undefined => {
  if (post) return { conversation: post.by, turn: post.id, channel: post.channel };
  return conversation && turn ? { conversation, turn } : undefined;
});
const seat = computed(() => sidecar.sessionOf(reply.value?.conversation)?.seat);
const writer = computed(() => seat.value?.role);

if (conversation) provide(ProseKeys.conversation, conversation);
if (files) provide(ProseKeys.files, files);
if (cast)
  provide(
    ProseKeys.cast,
    computed<Cast>(() => cast ?? new Map()),
  );
provide(ProseKeys.framed, framed && !isWords);
provide(ProseKeys.typed, isTyped || isLog);
if (!useMessageParts()) provideMessageParts(() => value);
provide(ProseKeys.reply, reply);

const checkedOf = (nodes: Node[]): Node[] => {
  if (isLog) return MarkdownTree.bare(nodes);
  const world = { catalogue: sidecar.catalogue, sessions: sidecar.sessions };
  const gated = reply.value ? PressGates.gate(nodes, PressWorlds.seatsOf(world, seat.value)) : nodes;
  return MarkdownTree.check(gated, reply.value ? { gate: true, writer: writer.value } : {});
};

const mediaOf = isWords ? MediaRefs.withRefs : MediaRefs.withMedia;

const cardsAbove = async (): Promise<number> =>
  above ? PressCards.cardsOf(checkedOf((await ProseTree.parse(above)).nodes)).length : 0;

watch(
  [() => value, known, pageSlugs, ticketKnown, writer, () => sidecar.ready, () => linesOf?.value],
  async ([next]) => {
    const hidden = MentionRefs.hide(next);
    const [parsed, cards] = await Promise.all([ProseTree.parse(hidden.text, isTyped ? "typed" : "chat"), cardsAbove()]);
    if (next !== value) return;
    const carded = PressCards.withCards(checkedOf(parsed.nodes), { above: cards, isSeated: sidecar.ready });
    const named = ConversationRefs.withRefs(carded, titles.value);
    const marked = MentionRefs.withMentions(named, { hidden, withHandles: !!cast });
    const paged = ProseTree.withPages(marked, pages.value);
    const media = files ? mediaOf(paged) : paged;
    const pasted = images ? ImageRefs.withRefs(media, images) : media;
    const nodes = conversation ? FileRefs.withRefs(pasted) : pasted;
    const lined = linesOf?.value ? SideQuestion.withLineRefs(nodes, linesOf.value) : nodes;
    tree.value = { ...parsed, nodes: TicketRefs.withRefs(ChannelRefs.withRefs(lined), ticketIds.value) };
  },
  { immediate: true },
);
</script>

<template>
  <div class="prose" :data-typed="isTyped">
    <MarkdownDocument v-if="drawn" :components="ProseParts" :value="drawn" />
    <p v-else class="raw">{{ value }}</p>
  </div>
</template>

<style scoped>
.prose {
  --prose-gap: 1lh;
  @apply min-w-0 ink-text-body wrap-anywhere;
}

.raw {
  @apply m-0 whitespace-pre-wrap;
}

.prose[data-typed="true"] :deep(:is(p, li)) {
  @apply whitespace-pre-wrap;
}

.prose :deep(.comark-content > :first-child) {
  @apply mt-0;
}

.prose :deep(.comark-content > :last-child) {
  @apply mb-0;
}

.prose :deep(p:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(ul:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(ol:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(pre:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(blockquote:not(:where([class*="ink-"], .prose [class*="ink-"] *))),
.prose :deep(.ink-table) {
  @apply mx-0 mt-0 mb-(--prose-gap);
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

.prose :deep(strong:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply font-medium;
}

.prose :deep(.contains-task-list) {
  @apply list-none pl-0.5;
}

.prose :deep(.task-list-item-checkbox) {
  @apply pointer-events-none mr-1.5 align-[-3px];
}

.prose :deep(a:not(:where([class*="ink-"], .prose [class*="ink-"]:not(.ink-popover__trigger) *))) {
  @apply text-ink underline underline-offset-2;
}

.prose :deep(a:hover:not(:where([class*="ink-"], .prose [class*="ink-"]:not(.ink-popover__trigger) *))) {
  @apply decoration-2;
}

.prose :deep(code:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply ink-text-caption font-mono text-ink;
}

.prose :deep(pre:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply max-w-full rounded-lg border border-line bg-surface px-2.5 py-2;
}

.prose :deep(pre code:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply whitespace-pre text-inherit;
}

.prose :deep(.bare:last-child > pre) {
  @apply mb-0;
}

.prose :deep(blockquote:not(:where([class*="ink-"], .prose [class*="ink-"] *))) {
  @apply ink-quote mb-(--prose-gap);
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

.prose :deep(.part:not(:where([data-region="press-card"] *))) {
  @apply mb-3;
}

.prose :deep(.media-set) {
  @apply mt-2.5 mb-3;
}
</style>
