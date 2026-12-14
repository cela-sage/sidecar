<script lang="ts" setup>
import { AgentAvatar, Button, StatePill } from "@cela/design";
import { Handles } from "~~/shared/utils/handles";
import type { QuickTag } from "~/components/quick-prompt/list.vue";
import type { MentionSymbol, Typed } from "~/utils/mentions";
import { TicketBoard } from "~/utils/ticket/board";

interface Segment {
  text: string;
  isMark: boolean;
}

const quick = $quickPrompt();
const door = $door();
const sc = useSidecar();
const task = $task();
const tree = useOrgTree();
const box = useTemplateRef<HTMLTextAreaElement>("box");
const mirror = useTemplateRef<HTMLElement>("mirror");
const caret = ref(0);

const candidates = computed(() => Org.everyone(tree.value));
const tickets = computed(() => task.projects.flatMap((one) => TicketBoard.ticketsOf(sc.catalogue.value, one.key)));

const track = (): void => {
  caret.value = box.value?.selectionStart ?? quick.text.length;
};

const edit = (change: (from: Typed) => Typed): void => {
  const next = change({ text: quick.text, caret: caret.value });
  quick.text = next.text;
  void nextTick(() => {
    box.value?.focus();
    box.value?.setSelectionRange(next.caret, next.caret);
    caret.value = next.caret;
  });
};

const mentions = useMentionMenu({
  typed: () => ({ text: quick.text, caret: caret.value }),
  candidates: () => candidates.value,
  tickets: () => tickets.value,
  edit,
  hasShell: false,
});

const agentOf = (word: string): QuickTag | undefined => {
  const one = candidates.value.find(
    (each) => each.key === word || each.agent?.name.toLowerCase() === word.toLowerCase(),
  );
  if (!one?.agent) return undefined;
  const face = faceOf({ name: one.agent.name, role: one.role });
  return { id: `@${one.key}`, kind: "agent", name: one.agent.name, agent: face };
};

const refTags = computed(() =>
  Handles.refs(quick.text).map(({ start, end, kind, title, id }) => {
    const one = kind === "ticket" ? undefined : candidates.value.find((each) => each.key === id);
    const face = one?.agent ? faceOf({ name: one.agent.name, role: one.role }) : undefined;
    const tag: QuickTag = { id: `${kind}:${id}`, kind: kind === "ticket" ? "ticket" : "agent", name: title };
    return { start, end, tag: face ? { ...tag, agent: face } : tag };
  }),
);

const handleTags = computed(() =>
  Handles.of(quick.text).flatMap(({ start, end, word }) => {
    const tag = agentOf(word);
    return tag ? [{ start, end, tag }] : [];
  }),
);

const marked = computed(() => [...refTags.value, ...handleTags.value].toSorted((a, b) => a.start - b.start));

const tags = computed(() => [...new Map(marked.value.map(({ tag }) => [tag.id, tag])).values()]);

// The textarea draws no colour of its own, so this copy under it is what shows a tag as one piece.
const segments = computed(() => {
  const out: Segment[] = [];
  let at = 0;
  for (const { start, end } of marked.value) {
    if (start < at) continue;
    if (start > at) out.push({ text: quick.text.slice(at, start), isMark: false });
    out.push({ text: quick.text.slice(start, end), isMark: true });
    at = end;
  }
  if (at < quick.text.length) out.push({ text: quick.text.slice(at), isMark: false });
  return out;
});

const type = (symbol: MentionSymbol): void =>
  edit(({ text }) => {
    const next = `${text}${text && !text.endsWith(" ") ? " " : ""}${symbol}`;
    return { text: next, caret: next.length };
  });

const onKey = (event: KeyboardEvent): void => {
  if (event.isComposing || mentions.onKey(event) || !isPlainEnter(event)) return;
  event.preventDefault();
  void quick.send();
};

// An open menu takes Esc first, so only a second one closes the panel and drops the draft.
const onPanelKey = (event: KeyboardEvent): void => {
  if (event.key !== "Escape") return;
  event.stopPropagation();
  if (event.defaultPrevented) return;
  event.preventDefault();
  quick.close();
};

// The box scrolls past four lines, so the copy under it follows or it shows the first four while the caret moves on.
const scroll = (): void => {
  if (mirror.value && box.value) mirror.value.scrollTop = box.value.scrollTop;
};

watch(
  () => quick.text,
  () =>
    void nextTick(() => {
      track();
      scroll();
    }),
);

onMounted(() => box.value?.focus());
</script>

<template>
  <Teleport to="body">
    <div class="scrim" data-region="quick-prompt" @click.self="quick.close()">
      <section aria-label="Ask Chief of Staff" aria-modal="true" class="panel" role="dialog" @keydown="onPanelKey">
        <div class="head">
          <AgentAvatar
            :size="28"
            v-bind="faceOf({ name: 'Chief of Staff', role: 'EA', state: quick.failure ? 'error' : 'idle' })"
          />
          <div class="area">
            <div ref="mirror" aria-hidden="true" class="mirror">
              <template v-for="(one, at) in segments" :key="at"
                ><mark v-if="one.isMark" class="mark">{{ one.text }}</mark
                ><template v-else>{{ one.text }}</template></template
              >&#8203;
            </div>
            <textarea
              ref="box"
              v-model="quick.text"
              aria-label="Ask Chief of Staff"
              class="box"
              placeholder="Ask Chief of Staff"
              rows="1"
              @click="track"
              @keydown="onKey"
              @keyup="track"
              @scroll="scroll"
            />
          </div>
          <kbd class="esc ink-kbd">esc</kbd>
        </div>
        <QuickPromptList
          :candidates="candidates"
          :cursor="mentions.cursor.value"
          :menu="mentions.menu.value"
          :picking="mentions.picking.value"
          :rows="mentions.rows.value"
          :tags="tags"
          @pick="mentions.choose"
          @point="mentions.cursor.value = $event"
          @type="type"
        />
        <div class="bar">
          <template v-if="quick.failure">
            <StatePill state="error" />
            <span class="why" role="alert">{{ quick.failure }}</span>
          </template>
          <span v-else class="to">To {{ door.chief }}, in your room</span>
          <span class="line"><kbd class="ink-kbd">⇧↵</kbd>New line</span>
          <Button
            :disabled="!quick.text.trim() || quick.isSending"
            kbd="↵"
            size="sm"
            variant="primary"
            @click="quick.send()"
            >{{ quick.failure ? "Wake and send" : "Send" }}</Button
          >
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.scrim {
  @apply fixed inset-0 z-40 flex items-start justify-center bg-scrim pt-37;
}

.panel {
  @apply flex w-170 flex-col overflow-hidden rounded-xl bg-surface shadow-float;
  max-width: calc(100vw - --spacing(8));
}

.head {
  @apply flex items-start gap-3.5 px-5 pt-4.5 pb-4;
}

.area {
  @apply relative min-w-0 flex-1;
}

.mirror,
.box {
  @apply m-0 box-border min-h-7 w-full border-0 p-0 ink-text-heading leading-7 font-normal tracking-normal break-words whitespace-pre-wrap;
}

.mirror {
  @apply max-h-28 overflow-hidden text-ink;
}

.box {
  @apply absolute inset-0 resize-none overflow-y-auto bg-transparent text-transparent caret-ink outline-none placeholder:text-ink-tertiary;
}

.mark {
  @apply rounded-xs bg-surface-raised box-decoration-clone text-ink;
}

.esc {
  @apply mt-1.5 flex-none text-ink-tertiary;
}

.bar {
  @apply flex h-13 flex-none items-center gap-3 border-t border-t-line pr-2.5 pl-5;
}

.to {
  @apply flex-1 ink-text-small text-ink-secondary;
}

.why {
  @apply min-w-0 flex-1 ink-text-small text-ink;
}

.line {
  @apply flex items-center gap-1.5 ink-text-caption text-ink-tertiary;
}
</style>
