<script lang="ts" setup>
import { MenuItem, MenuList, MenuSeparator } from "@cela/design";
import type { CodeBranch, CodeRef } from "~~/shared/types/code";

const emit = defineEmits<{ rename: [name: string] }>();

const { act, ask, branches, picked, place } = $code();
const { isOpen, openAt, point } = useMenuAt();
const target = ref<CodeRef>();

const main = computed(() => branches.main?.name ?? "main");
const branch = computed(() => (target.value?.kind === "local" ? branches.named(target.value.name) : undefined));
const isOwn = computed(() => target.value?.kind === "local" && target.value.name !== main.value);
const pull = computed(() => branch.value && branches.pullOf(branch.value));
const isOpened = computed(() => place.isOpen && !!branch.value && branches.isOpened(branch.value));
const canRebase = computed(() => !!branch.value?.lag && !branch.value.base);
const canMerge = computed(() => !!branch.value && CodeLook.canMerge(branch.value, pull.value));
const canPush = computed(() => branches.hasRemote && !!branch.value?.ahead);

const openFor = ({ clientX, clientY }: MouseEvent, ref: CodeRef): void => {
  target.value = ref;
  picked.takeRef(ref);
  openAt(clientX, clientY);
};

const run = (close: () => void, what: (ref: CodeRef) => unknown): void => {
  close();
  if (target.value) void what(target.value);
};

const withBranch = (close: () => void, what: (branch: CodeBranch) => unknown): void => {
  close();
  if (branch.value) void what(branch.value);
};

const compare = (ref: CodeRef): void => {
  place.open();
  picked.takeRef(ref);
};

const remove = async ({ name }: CodeRef): Promise<void> => {
  const held = branch.value ?? branches.picked;
  if (held?.name === name) await ask.open("delete", held);
};

defineExpose({ openFor });
</script>

<template>
  <Popover v-model:open="isOpen" align="start" :at="point" :offset="0" :width="56">
    <template #default="{ close }">
      <MenuList label="Branch">
        <MenuItem :disabled="isOpened" kbd="↵" @click="run(close, act.open)">Open</MenuItem>
        <MenuItem v-if="isOwn || target?.kind === 'remote'" @click="run(close, compare)">
          Compare with {{ branch?.base ?? main }}
        </MenuItem>
        <template v-if="isOwn">
          <MenuSeparator />
          <MenuItem :disabled="!canRebase" @click="withBranch(close, act.rebase)">Rebase onto {{ main }}</MenuItem>
          <MenuItem :disabled="!canMerge" @click="withBranch(close, (one) => ask.open('merge', one))">
            Merge into {{ pull?.into ?? main }}…
          </MenuItem>
        </template>
        <template v-if="target?.kind === 'local'">
          <MenuSeparator />
          <MenuItem :disabled="!canPush" @click="withBranch(close, (one) => ask.open('push', one))">Push…</MenuItem>
        </template>
        <template v-if="isOwn">
          <MenuSeparator />
          <MenuItem kbd="F2" @click="run(close, ({ name }) => emit('rename', name))">Rename</MenuItem>
          <MenuItem danger kbd="⌫" @click="run(close, remove)">Delete…</MenuItem>
        </template>
      </MenuList>
    </template>
  </Popover>
</template>
