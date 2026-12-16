<script lang="ts" setup>
import { AgentAvatar, Button, StatePill } from "@cela/design";
import { Handles } from "~~/shared/utils/handles";
import type { QuickTag } from "~/components/quick-prompt/list.vue";
import type { MentionSymbol } from "~/utils/mentions";
import { TicketBoard } from "~/utils/ticket/board";

const quick = $quickPrompt();
const door = $door();
const sc = useSidecar();
const task = $task();
const tree = useOrgTree();
const input = useTemplateRef<{ focus: () => void; focusEnd: () => void; isPicking: boolean }>("input");
const body = useTemplateRef<HTMLElement>("body");

const candidates = computed(() => Org.everyone(tree.value));
const tickets = computed(() => task.projects.flatMap((one) => TicketBoard.ticketsOf(sc.catalogue.value, one.key)));

const agentOf = (word: string): QuickTag | undefined => {
  const one = candidates.value.find(
    (each) => each.key === word || each.agent?.name.toLowerCase() === word.toLowerCase(),
  );
  if (!one?.agent) return undefined;
  const face = faceOf({ name: one.agent.name, role: one.role });
  return { id: `@${one.key}`, kind: "agent", name: one.agent.name, agent: face };
};

const tags = computed(() => {
  const refs = Handles.refs(quick.text).map(({ kind, title, id }): QuickTag => {
    const one = kind === "ticket" ? undefined : candidates.value.find((each) => each.key === id);
    const face = one?.agent ? faceOf({ name: one.agent.name, role: one.role }) : undefined;
    const tag: QuickTag = { id: `${kind}:${id}`, kind: kind === "ticket" ? "ticket" : "agent", name: title };
    return face ? { ...tag, agent: face } : tag;
  });
  const handles = Handles.of(quick.text).flatMap(({ word }) => agentOf(word) ?? []);
  return [...new Map([...refs, ...handles].map((tag) => [tag.id, tag])).values()];
});

const type = (symbol: MentionSymbol): void => {
  const { text } = quick;
  quick.text = `${text}${text && !text.endsWith(" ") ? " " : ""}${symbol}`;
  void nextTick(() => input.value?.focusEnd());
};

onMounted(() => input.value?.focus());
</script>

<template>
  <Teleport to="body">
    <div class="scrim" data-region="quick-prompt" @click.self="quick.close()">
      <section aria-label="Ask Chief of Staff" aria-modal="true" class="panel" role="dialog">
        <div class="head">
          <AgentAvatar
            :size="28"
            v-bind="faceOf({ name: 'Chief of Staff', role: 'EA', state: quick.failure ? 'error' : 'idle' })"
          />
          <ComposerInput
            ref="input"
            v-model="quick.text"
            :candidates="candidates"
            class="input"
            :has-commands="false"
            :has-shell="false"
            label="Ask Chief of Staff"
            :menu-to="body ?? undefined"
            placeholder="Ask Chief of Staff"
            :tickets="tickets"
            @escape="quick.close()"
            @send="quick.send()"
          />
          <kbd class="esc ink-kbd">esc</kbd>
        </div>
        <div ref="body" class="body">
          <QuickPromptList v-if="!input?.isPicking" :tags="tags" @type="type" />
        </div>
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
  @apply flex w-170 flex-col rounded-xl bg-surface shadow-float;
  max-width: calc(100vw - --spacing(8));
}

.head {
  @apply flex items-start gap-3.5 px-5 pt-4.5 pb-4;
}

.input {
  @apply relative min-w-0 flex-1 pt-0.5;
}

.body {
  @apply box-border flex min-h-38 flex-col gap-px border-t border-t-line p-2;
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
