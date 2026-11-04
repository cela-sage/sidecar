<script lang="ts">
import type { MarkdownDocument as Tree, Node } from "comark";
import ProseCode from "./prose-code.vue";
import ProseCommand from "./prose-command.vue";
import ProseConversation from "./prose-conversation.vue";
import ProseFile from "./prose-file.vue";
import ProseFold from "./prose-fold.vue";
import ProseLine from "./prose-line.vue";
import ProseLink from "./prose-link.vue";
import ProseMediaRef from "./prose-media-ref.vue";
import ProseMediaSet from "./prose-media-set.vue";
import ProseMention from "./prose-mention.vue";
import ProsePage from "./prose-page.vue";

const COMPONENTS = {
  a: ProseLink,
  "command-ref": ProseCommand,
  "conversation-ref": ProseConversation,
  "file-ref": ProseFile,
  fold: ProseFold,
  "line-ref": ProseLine,
  "media-ref": ProseMediaRef,
  "media-set": ProseMediaSet,
  "mention-ref": ProseMention,
  "page-frame": ProsePage,
  pre: ProseCode,
};
</script>

<script lang="ts" setup>
import type { Cast } from "~/utils/channel-cast";

const {
  canRun = false,
  cast,
  conversation,
  filesOf,
  foldsOf,
  isFramed = false,
  lineRefsOf,
  value,
} = defineProps<{
  canRun?: boolean;
  cast?: Cast;
  conversation?: string;
  filesOf?: string;
  foldsOf?: string;
  isFramed?: boolean;
  lineRefsOf?: string;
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

if (conversation) provide(ProseKeys.conversation, conversation);
provide(ProseKeys.canRun, canRun);
if (files) provide(ProseKeys.files, files);
if (cast) provide(ProseKeys.cast, computed<Cast>(() => cast ?? new Map()));
provide(ProseKeys.framed, framed);

const shape = (nodes: Node[]): Node[] => {
  const marked = cast ? MentionRefs.withMentions(nodes) : nodes;
  const paged = ProseTree.withPages(ConversationRefs.withRefs(marked, titles.value), pages.value);
  const media = files ? MediaRefs.withMedia(paged) : paged;
  const referenced = conversation ? FileRefs.withRefs(media) : media;
  const runnable = canRun ? SuggestedCommand.withRefs(referenced) : referenced;
  return lineRefsOf ? SideQuestion.withLineRefs(runnable, lineRefsOf) : runnable;
};

watch(
  [() => value, known, pageSlugs],
  async ([next]) => {
    const parsed = await ProseTree.parse(next);
    if (next !== value) return;
    const nodes =
      foldsOf && conversation
        ? ProseFolds.withFolds({ raw: parsed.nodes, groups: parsed.nodes.map((node) => shape([node])), prefix: foldsOf })
        : shape(parsed.nodes);
    tree.value = { ...parsed, nodes };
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
  @apply min-w-0 typo-body wrap-anywhere;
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
.prose :deep(p),
.prose :deep(ul),
.prose :deep(ol),
.prose :deep(pre),
.prose :deep(blockquote),
.prose :deep(table) {
  @apply mx-0 mt-0 mb-[1lh];
}

/* @cela/design makes every p inline with a block ::after, and an inline box ignores the margin above. */
.prose :deep(p) {
  @apply block after:content-none;
}

.prose :deep(li > ul),
.prose :deep(li > ol) {
  @apply mb-0;
}

.prose :deep(.fold-frame),
.prose :deep(.fold-stub) {
  @apply mx-0 mt-0 mb-[1lh];
}

/* A fold takes the blank line below its block, so the block inside gives up its own at either end. */
.prose :deep(.fold-body > :first-child) {
  @apply mt-0;
}

.prose :deep(.fold-body > :last-child) {
  @apply mb-0;
}

.prose :deep(h1),
.prose :deep(h2),
.prose :deep(h3),
.prose :deep(h4),
.prose :deep(h5),
.prose :deep(h6) {
  @apply mx-0 mt-3 mb-1.5 typo-body-strong leading-snug font-bold;
}

.prose :deep(h1) {
  @apply typo-heading;
}

.prose :deep(h2) {
  @apply typo-subheading font-bold;
}

.prose :deep(ul),
.prose :deep(ol) {
  @apply pl-4.5;
}

.prose :deep(ul) {
  @apply list-disc;
}

.prose :deep(ol) {
  @apply list-decimal;
}

.prose :deep(li) {
  @apply mx-0 mt-0 mb-0.75;
}

.prose :deep(li > p) {
  @apply m-0;
}

.prose :deep(.contains-task-list) {
  @apply list-none pl-0.5;
}

.prose :deep(.task-list-item-checkbox) {
  @apply pointer-events-none mr-1.5 align-baseline accent-primary;
}

.prose :deep(a) {
  @apply text-primary underline underline-offset-2;
}

.prose :deep(a:hover) {
  @apply decoration-2;
}

.prose :deep(code) {
  @apply font-mono typo-caption text-primary-deep;
}

/* The bubble is width-capped, so a long line has to scroll here or it drags the layout wider. */
.prose :deep(pre) {
  @apply max-w-full overflow-x-auto rounded-field border border-border bg-raised px-2.5 py-2;
}

.prose :deep(pre code) {
  @apply whitespace-pre text-inherit;
}

.prose :deep(blockquote) {
  @apply rounded-r-selector border-l-3 border-l-border-strong bg-sunken px-3 py-1.5 typo-caption leading-normal text-muted;
}

.prose :deep(blockquote > :last-child) {
  @apply mb-0;
}

.prose :deep(hr) {
  @apply mx-0 my-3 border-0 border-t border-t-border;
}

.prose :deep(table) {
  @apply block w-max max-w-full border-collapse overflow-x-auto;
}

.prose :deep(th),
.prose :deep(td) {
  @apply border border-border-strong px-2.5 py-1 text-left align-top;
}

.prose :deep(th) {
  @apply text-center font-normal whitespace-nowrap;
}

.prose :deep(img) {
  @apply max-w-full rounded-field;
}

.prose :deep(.media-set) {
  @apply mt-2.5 mb-3;
}
</style>
