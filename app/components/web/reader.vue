<script lang="ts" setup>
import { Badge, Button, ErrorLine, Tooltip } from "@cela/design";
import { until, useDebounceFn } from "@vueuse/core";
import { union } from "es-toolkit";
import type { FrameAnchor, FrameMark } from "~/types/frame";
import type { WebArrival } from "~~/shared/types/web";
import type { ArtifactDetail, ArtifactMeta, ReviewThread } from "~~/shared/types/artifact";

const { conversation, slug } = defineProps<{ conversation: string; slug: string }>();

const RELOADED = "The page reloaded with the change";

const sc = useSidecar();
const chrome = useChrome();
const route = useRoute();
const web = $web();
const sides = $sideQuestion();
const { run: readArtifact } = useAction(api.artifact.read);
const { run: savePlace } = useAction(api.web.move);

const marks = ref<FrameMark[]>([]);
const anchors = ref<FrameAnchor[]>([]);
const measured = ref(false);
const fresh = ref<string[]>([]);
const answered = new Map<string, number>();
const isShown = useFaceShown();
let shown = "";

// Files can point the shared artifact elsewhere while this face waits behind it, and losing the entry would drop the frame.
const held = ref<ArtifactDetail>();
watch(
  () => sc.artifact.value,
  (got) => {
    if (got?.slug === slug) held.value = got;
  },
  { immediate: true },
);
const entry = computed(() => (held.value?.slug === slug ? held.value : undefined));
// The list already holds the address, so the webview can start before the read of the entry answers.
const shell = computed<ArtifactMeta | undefined>(
  () => entry.value ?? sc.catalogue.value.find((one) => one.slug === slug),
);
// Seeded as soon as the entry reads, so the arrows know the way back before the page has loaded.
watch(entry, (got) => web.seed(got?.trail));
const address = computed(() => web.page?.url ?? shell.value?.url);
// Threads are keyed by the whole address, since one artifact can go from site to site.
const page = computed(() => (address.value ? Web.addressOf(address.value) : ""));
const where = computed(() => (address.value ? Web.shortOf(address.value, {}) : "/"));
const host = computed(() => (address.value ? new URL(address.value).host : slug));
const threads = computed(() => Web.threadsOn(entry.value?.threads ?? [], page.value));
const notices = computed(() => Object.fromEntries(fresh.value.map((id) => [id, RELOADED])));
const isDown = computed(() => web.state === "down");
// The webview draws from the list, so a read that fails is said over it instead of in place of it.
const unread = computed(() => sc.missing.value === slug && !entry.value);

const downLine = computed(() =>
  address.value && Web.isLocal(address.value)
    ? `Nothing answers on ${host.value}. Start the app, then reload.`
    : `Nothing answers on ${host.value} right now. Reload to try again.`,
);

// The rewrite changed the words the thread quotes, so the block is found by where the note was made, its key, first.
const changed = computed(() => {
  const open = threads.value.filter((thread) => fresh.value.includes(thread.id) && thread.status !== "resolved");
  const { pins } = anchorThreads({ anchors: anchors.value, marks: marks.value, threads: threads.value });
  const found = new Map<string, FrameMark>();
  for (const thread of open) {
    const pin = pins.find((one) => one.threads.some((held) => held.id === thread.id));
    const mark = marks.value.find((one) => one.top === pin?.top);
    if (mark) found.set(mark.key, mark);
  }
  return [...found.values()];
});

const awaiting = computed(() =>
  threads.value.some((thread) => thread.status !== "resolved" && thread.replies.at(-1)?.by !== "claude"),
);

const claudeSaid = (thread: ReviewThread): number => thread.replies.filter((reply) => reply.by === "claude").length;

const refresh = async (reloaded: boolean): Promise<void> => {
  const got = await readArtifact(slug).catch(() => undefined);
  if (!got || sc.slug.value !== slug) return;
  sc.artifact.value = got;
  const next: string[] = [];
  for (const thread of got.threads) {
    if (reloaded && answered.has(thread.id) && claudeSaid(thread) > (answered.get(thread.id) ?? 0))
      next.push(thread.id);
    answered.set(thread.id, claudeSaid(thread));
  }
  if (next.length) fresh.value = union(fresh.value, next);
};

const recheck = useDebounceFn(() => void refresh(true), 1200);

// A thread left during this visit counts from here, or Claude's first answer to it would read as old news.
watch(
  () => entry.value?.threads ?? [],
  (all) => {
    for (const thread of all) if (!answered.has(thread.id)) answered.set(thread.id, claudeSaid(thread));
  },
);

const removeFailure = ref<string>();

const removeEntry = async (): Promise<void> => {
  if (!entry.value) return;
  removeFailure.value = undefined;
  removeFailure.value = await web.remove(entry.value);
  if (!removeFailure.value && route.params.slug) await navigateTo(`/c/${conversation}`);
};

const onMarks = (next: FrameMark[]): void => {
  marks.value = next;
  measured.value = true;
  const text = next.map((mark) => mark.text).join("\n");
  if (shown && text !== shown && awaiting.value) void recheck();
  shown = text;
};

// The page can load before the read answers, and the trail it extends comes from that read, so the record waits for it.
const READ_WAIT_MS = 15_000;

// The record keeps the last page, its title and the way back to it, so the list and a reopen land where the person left off.
const onPage = async (how: WebArrival): Promise<void> => {
  const at = web.page;
  if (!at) return;
  await until(entry).toBeTruthy({ timeout: READ_WAIT_MS });
  if (!entry.value) return;
  web.seed(entry.value?.trail);
  web.arrive({ how, url: at.url });
  void refresh(true);
  await savePlace(slug, { title: at.title, trail: web.trail, url: at.url }).catch(() => undefined);
  sc.catalogue.value = sc.catalogue.value.map((meta): ArtifactMeta =>
    meta.slug === slug ? { ...meta, title: at.title || meta.title, url: at.url } : meta,
  );
};

// Re-asserted after every pull, like the conversation key: the poll re-picks a slug whenever the held one is unknown.
watch(
  [() => conversation, () => slug, () => sc.sessions.value, isShown],
  () => {
    if (!isShown.value) return;
    sc.sessionKey.value = conversation;
    sc.slug.value = slug;
  },
  { immediate: true },
);

watch(
  () => slug,
  (_, left) => {
    web.reset();
    marks.value = [];
    measured.value = false;
    anchors.value = [];
    fresh.value = [];
    answered.clear();
    shown = "";
    chrome.comment.disarm();
    if (left) sides.leave({ key: conversation, surface: "artifact", place: left });
    void refresh(false);
  },
  { immediate: true },
);

onScopeDispose(() => {
  web.reset();
  chrome.comment.disarm();
  sides.leave({ key: conversation, surface: "artifact", place: slug });
});
</script>

<template>
  <div class="web-page" data-region="artifact-view">
    <div v-if="!shell" class="blank">
      <p v-if="!sc.ready.value" class="state ink-breathe">Reading the page…</p>
      <p v-else class="state error">
        <b>{{ slug }}</b> could not be read from Sidecar's web entries.
      </p>
    </div>

    <template v-else>
      <div v-if="isDown" class="down" role="status">
        <p class="why">{{ downLine }}</p>
        <div class="actions">
          <Tooltip label="Reload" kbd="⌘R">
            <Button size="sm" variant="secondary" @click="web.reload()">Reload</Button>
          </Tooltip>
          <Tooltip label="Remove from Artifacts, the app isn't touched">
            <Button data-region="remove-entry" size="sm" variant="danger" @click="removeEntry">Remove entry</Button>
          </Tooltip>
        </div>
        <ErrorLine v-if="removeFailure" :text="removeFailure" />
      </div>

      <CommentLayer
        v-show="!isDown"
        v-slot="{ canAsk, inset }"
        :anchors="anchors"
        :marks="marks"
        :notices="notices"
        :page="where"
        :ready="measured"
        scrolls
        :slug="slug"
        :threads="threads"
      >
        <div class="live">
          <p v-if="unread" class="unread" role="alert">
            <b>{{ slug }}</b> could not be read from Sidecar's web entries.
          </p>
          <WebFrame
            :can-ask="canAsk"
            :inset="inset"
            :slug="slug"
            :url="shell.url ?? ''"
            @anchors="anchors = $event"
            @load="refresh(true)"
            @marks="onMarks"
            @page="onPage"
          />
          <span
            v-for="mark in changed"
            :key="mark.key"
            class="changed cela-spotlight"
            :style="{
              height: `${mark.height + 12}px`,
              left: `${mark.left - 6}px`,
              top: `${mark.top - 6}px`,
              width: `${mark.width + 12}px`,
            }"
          >
            <Badge class="tag">Changed</Badge>
          </span>
        </div>
      </CommentLayer>
    </template>
  </div>
</template>

<style scoped>
.web-page {
  @apply flex min-h-0 min-w-0 flex-1;
}

.live {
  @apply relative flex min-w-0 flex-1 overflow-hidden;
}

.unread {
  @apply absolute inset-x-0 top-0 z-10 m-0 bg-surface-raised px-4 py-2 ink-text-body text-danger;
}

.changed {
  @apply pointer-events-none absolute rounded-md border-2 border-success ring-4 ring-line;
}

.tag {
  @apply absolute -top-4.25 right-3;
}

.down,
.blank {
  @apply flex flex-1 flex-col items-center justify-center gap-3.5 px-10 py-0 text-center;
}

.state {
  @apply state-line text-center;
}

.error {
  @apply text-danger;
}

.why {
  @apply state-line max-w-90 text-pretty;
}

.actions {
  @apply flex flex-wrap justify-center gap-2;
}
</style>
