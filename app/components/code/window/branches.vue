<script lang="ts" setup>
import { Icon, TextField } from "@cela/design";
import { orderBy } from "es-toolkit";
import type { CodeRef } from "~~/shared/types/code";

const { act, ask, branches, picked, place } = $code();
const list = useTemplateRef<HTMLElement>("list");
const menu = useTemplateRef<{ openFor: (event: MouseEvent, ref: CodeRef) => void }>("menu");
const words = ref("");
const renaming = ref<string>();

const parts = computed(() =>
  CodeRefList.partsOf({
    folds: place.left.folds ?? [],
    held: orderBy(
      branches.all.filter((one) => one.tree),
      [branches.isYours],
      ["desc"],
    ),
    refs: branches.refs,
    words: words.value,
    ...filled({ main: branches.main?.name }),
  }),
);

const fold = (id: string): void => {
  const folds = new Set(place.left.folds);
  if (!folds.delete(id)) folds.add(id);
  place.keep({ folds: [...folds] });
};

const press = ({ id, ref }: CodeRefRow): void => (ref ? picked.takeRef(ref) : fold(id));

const open = ({ ref }: CodeRefRow): void => {
  if (ref && ref.kind !== "tag") void act.open(ref);
};

const isOwn = (ref?: CodeRef): ref is CodeRef => ref?.kind === "local" && ref.name !== branches.main?.name;

const remove = ({ ref }: CodeRefRow): void => {
  const branch = isOwn(ref) ? branches.named(ref.name) : undefined;
  if (branch) void ask.open("delete", branch);
};

const rename = ({ ref }: CodeRefRow): void => {
  if (isOwn(ref)) renaming.value = ref.name;
};

const isRenaming = ({ ref }: CodeRefRow): boolean => ref?.kind === "local" && ref.name === renaming.value;

const askMenu = (event: MouseEvent, { ref }: CodeRefRow): void => {
  if (ref && ref.kind !== "tag") menu.value?.openFor(event, ref);
};

const turn = (row: CodeRefRow, isOpen: boolean): void => {
  if (!row.ref && row.isOpen !== isOpen) fold(row.id);
};

const move = (by: number): void => {
  const rows = [...(list.value?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? [])];
  rows[rows.findIndex((one) => one === document.activeElement) + by]?.focus();
};

const enterList = (): void => list.value?.querySelector<HTMLElement>('[role="treeitem"]')?.focus();

const doneRenaming = (): void => {
  renaming.value = undefined;
};

const showPicked = async (): Promise<void> => {
  await nextTick();
  if (list.value?.matches(":hover")) return;
  list.value?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
};

watch(() => branches.picked?.name, showPicked, { immediate: true });
</script>

<template>
  <nav class="branches" aria-label="Branches">
    <TextField
      v-model="words"
      aria-label="Find a branch or a tag"
      class="seek"
      icon="search"
      placeholder="Branch or tag"
      type="search"
      @keydown.down.prevent="enterList"
    />
    <div ref="list" class="list" role="tree" @keydown.down.prevent="move(1)" @keydown.up.prevent="move(-1)">
      <button
        v-if="!words"
        class="all plain-button focusable"
        role="treeitem"
        type="button"
        :aria-selected="branches.isAll"
        @click="picked.takeRef()"
      >
        <span class="mark"><Icon name="gitBranch" /></span>
        All branches
      </button>
      <template v-for="part in parts" :key="part.kind">
        <h3 class="part">{{ part.name }}</h3>
        <template v-for="row in part.rows" :key="row.id">
          <CodeWindowRename v-if="renaming && isRenaming(row)" :name="renaming" @done="doneRenaming" />
          <CodeWindowRef
            v-else
            :row="row"
            :words="words"
            @click="press(row)"
            @contextmenu.prevent="askMenu($event, row)"
            @dblclick="open(row)"
            @keydown.delete.prevent="remove(row)"
            @keydown.enter.prevent="row.ref ? open(row) : fold(row.id)"
            @keydown.f2.prevent="rename(row)"
            @keydown.left.prevent="turn(row, false)"
            @keydown.right.prevent="turn(row, true)"
          />
        </template>
        <button v-if="part.all" class="more plain-button focusable" type="button" @click="fold(CodeRefList.ALL_TAGS)">
          All {{ part.all }} tags
        </button>
      </template>
      <p v-if="words && !parts.length" class="none">No branch or tag has “{{ words }}”</p>
    </div>
    <CodeWindowMenu ref="menu" @rename="renaming = $event" />
  </nav>
</template>

<style scoped>
.branches {
  @apply flex min-h-0 flex-col;
}

.seek {
  @apply m-2 w-auto flex-none;
}

.list {
  @apply flex min-h-0 flex-1 scrollbar-none flex-col overflow-y-auto px-2 pb-2;
}

.all {
  @apply flex h-7 flex-none items-center gap-2 rounded-lg px-2.5 text-left ink-text-body text-ink;
}

.all:is(:hover, [aria-selected="true"]) {
  @apply bg-surface-raised;
}

.mark {
  @apply grid w-4.5 flex-none place-items-center text-ink-tertiary;
}

.part {
  @apply m-0 flex-none px-2.5 pt-2.5 pb-1 ink-text-small-strong text-ink-tertiary;
}

.more {
  @apply flex h-7 flex-none items-center rounded-lg pr-2.5 pl-9 text-left ink-text-small text-ink-tertiary;
}

.more:hover {
  @apply bg-surface-raised text-ink;
}

.none {
  @apply state-list;
}
</style>
