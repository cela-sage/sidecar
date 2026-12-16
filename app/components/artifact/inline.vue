<script lang="ts" setup>
import { ErrorLine } from "@cela/design";
import type { FastModelReply, FastModelRequest } from "~~/shared/types/models";
import type { FrameSelection } from "~/types/frame";

const props = defineProps<{
  held?: boolean;
  live?: boolean;
  selection: FrameSelection;
  slug: string;
}>();

const emit = defineEmits<{ applied: []; done: [] }>();

const PANEL_W = 320;

const chrome = useChrome();
const sc = useSidecar();
const instruction = ref("");
const pending = ref(false);
const failure = ref<string>();
const field = ref<HTMLInputElement>();
const panel = ref<HTMLElement>();

const left = computed(() => Math.max(0, props.selection.left - PANEL_W / 2));
const top = computed(() => props.selection.bottom + 8);

const contextOf = (): string => {
  return [props.selection.mark.text, props.selection.path, sc.artifact.value?.path].filter(Boolean).join("\n");
};

const ask = async (): Promise<void> => {
  const text = instruction.value.trim();
  if (!text || pending.value) return;
  const { live = true, selection, slug } = props;
  if (!live) {
    chrome.toast("Switch to latest to change the page", "warning");
    return;
  }
  const quote = selection.quote;
  failure.value = undefined;
  pending.value = true;
  try {
    const body = {
      context: contextOf(),
      instruction: text,
      selection: quote,
      task: "edit",
    } satisfies FastModelRequest;
    const reply = await $fetch<FastModelReply>("/api/models/fast", { body, method: "POST" });
    if (reply.kind !== "edit") {
      chrome.toast("The model answered instead of editing", "warning");
      return;
    }
    try {
      await $fetch(`/api/artifacts/${slug}/edit`, {
        body: { path: selection.path, replacement: reply.replacement, selection: quote },
        method: "POST",
      });
    } catch (error) {
      failure.value = failReason(error) ?? "The edit could not be applied";
      return;
    }
    emit("applied");
  } catch (error) {
    failure.value = nextStep(failReason(error) ?? "The model could not finish that", "Ask again in a moment.");
  } finally {
    pending.value = false;
  }
};

const dismiss = (): void => {
  if (props.held) return;
  emit("done");
};

// Disable-on-pending blurs the field; that must not abort the in-flight edit.
const dismissIdle = (): void => {
  if (pending.value) return;
  dismiss();
};

const onFieldKey = (event: KeyboardEvent): void => {
  if (event.key === "Escape") {
    dismiss();
    return;
  }
  if (event.key !== "Enter" || event.shiftKey) return;
  event.preventDefault();
  void ask();
};

const outside = (node: EventTarget | undefined): boolean => {
  return !(node instanceof Element && node.closest("[data-region='inline-panel']"));
};

onMounted(() => {
  void nextTick(() => field.value?.focus());
  const onWin = (event: KeyboardEvent): void => {
    if (event.key === "Escape") dismiss();
  };
  const onFocus = (event: FocusEvent): void => {
    if (outside(event.relatedTarget ?? document.activeElement ?? undefined)) dismissIdle();
  };
  const onDown = (event: MouseEvent): void => {
    if (outside(event.target ?? undefined)) dismissIdle();
  };
  window.addEventListener("keydown", onWin);
  window.addEventListener("mousedown", onDown);
  panel.value?.addEventListener("focusout", onFocus);
  onScopeDispose(() => {
    window.removeEventListener("keydown", onWin);
    window.removeEventListener("mousedown", onDown);
    panel.value?.removeEventListener("focusout", onFocus);
  });
});
</script>

<template>
  <div ref="panel" class="wrap" data-region="inline-panel" :style="{ left: `${left}px`, top: `${top}px` }">
    <div class="panel" :data-pending="pending">
      <div class="ink-input">
        <input
          ref="field"
          v-model="instruction"
          aria-label="Change this to"
          class="ink-input__el"
          :disabled="pending"
          placeholder="Change this to…"
          @keydown="onFieldKey"
        />
      </div>
      <footer>
        <ErrorLine v-if="failure && !pending" :text="failure" />
        <span v-else class="hint">{{ pending ? "working…" : "↵ edits it, esc closes" }}</span>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.wrap {
  @apply absolute z-31 w-80 max-w-[calc(100%_-_24px)];
}

.panel {
  @apply flex flex-col gap-2 rounded-lg border border-line bg-surface-raised px-3 py-2.5 shadow-float [--ink-fill:var(--surface)];
}

.panel[data-pending="true"] {
  @apply opacity-72;
}

footer {
  @apply flex items-center gap-1.5;
}

.hint {
  @apply ml-auto ink-text-meta text-ink-tertiary;
}

@media (prefers-reduced-motion: reduce) {
  .panel {
    @apply transition-none;
  }
}
</style>
