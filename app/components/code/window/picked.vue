<script lang="ts" setup>
import { FileIcon, Icon } from "@cela/design";

const { act, branches, picked } = $code();
const { busy } = $conversation();

const branch = computed(() => (picked.pick?.kind === "branch" ? branches.picked : undefined));
const agent = computed(() => picked.work?.agent);
const isWorking = computed(() => !!agent.value && !!busy.keys[agent.value.key]?.doing);
const isWriting = computed(() => !!picked.work && !isWorking.value);
const pull = computed(() => branch.value && branches.pullOf(branch.value));
const also = computed(() => branch.value && branches.alsoIn(branch.value));

const title = computed(() => {
  if (picked.commit) return picked.commit.subject;
  if (picked.work) return "Not committed yet";
  if (branch.value?.isMain) return branch.value.name;
  return pull.value?.title ?? branch.value?.name ?? "";
});

const sub = computed(() => {
  const { commit, work } = picked;
  if (commit) return [commit.maker?.face.name ?? commit.author, When.stamp(commit.at), commit.short].join(" · ");
  if (work) return `${agent.value?.face.name} is working`;
  const one = branch.value;
  if (!one) return "";
  if (one.isMain) return one.commits ? `${plural(one.commits, "commit")} to push` : "Nothing to push";
  const by = one.maker ? ` by ${one.maker.face.name}` : "";
  if (!one.commits) return `Everything on it is on ${branches.main?.name ?? "main"}`;
  return pull.value ? `PR ${pull.value.number}${by}` : `${plural(one.commits, "commit")}${by}, no PR yet`;
});
</script>

<template>
  <section class="picked" aria-label="What is picked">
    <textarea
      v-if="isWriting"
      v-model="act.message"
      class="words"
      aria-label="What changed"
      placeholder="What changed. Left empty, Sidecar writes it"
      rows="2"
      @keydown.meta.enter.prevent="act.commit()"
    />
    <header v-else-if="title" class="head">
      <h2 class="title"><CodeSubject :text="title" /></h2>
      <p v-if="picked.commit && picked.change?.body" class="body">{{ picked.change.body }}</p>
      <p class="sub">{{ sub }}</p>
    </header>
    <div class="files">
      <CodeWindowFiles v-if="picked.files.length" :key="JSON.stringify(picked.pick)" :can-leave="isWriting" />
    </div>
    <button
      v-if="also && branch"
      class="also plain-button focusable"
      type="button"
      @click="picked.takeIn(also, branch)"
    >
      <FileIcon folder />
      <span class="where">Also changes {{ basename(also) }}</span>
      <Icon name="chevronRight" :size="14" />
    </button>
    <CodeWindowStop />
    <CodeWindowActs :is-writing="isWriting" />
  </section>
</template>

<style scoped>
.picked {
  @apply flex min-h-0 flex-col gap-3 px-4 pt-3.5 pb-4;
}

.words {
  @apply box-border field-sizing-content max-h-30 min-h-14 w-full flex-none resize-none scrollbar-none rounded-lg border-0 bg-surface-raised px-3 py-2.5 ink-text-body text-ink outline-none placeholder:text-ink-tertiary focus-visible:outline-2 focus-visible:outline-focus-ring;
}

.head {
  @apply flex flex-none flex-col gap-0.5;
}

.title {
  @apply m-0 line-clamp-3 ink-text-subheading text-ink;
}

.body {
  @apply m-0 max-h-20 scrollbar-none overflow-y-auto py-1 ink-text-small whitespace-pre-line text-ink-secondary;
}

.sub {
  @apply m-0 ink-text-small text-ink-tertiary;
}

.files {
  @apply -mx-2 min-h-0 flex-1 scrollbar-none overflow-y-auto;
}

.also {
  @apply -mx-2 flex h-8 flex-none items-center gap-2 rounded-lg px-2 text-left ink-text-small text-ink-secondary;
}

.also:hover {
  @apply bg-surface-raised text-ink;
}

.where {
  @apply min-w-0 flex-1 truncate;
}
</style>
