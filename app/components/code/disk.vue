<script lang="ts" setup>
import type { CodeBlameAsk } from "~~/shared/api/code";

const { blame, hasSaid = false, path } = defineProps<{ blame: CodeBlameAsk; path: string; hasSaid?: boolean }>();

const { place } = $code();
const turn = useCodeTurn();
</script>

<template>
  <FileEditor v-slot="{ api, editor, isDirty, save }" :conversation="place.key" is-plain :path="path" :turn="turn">
    <CodeWriter :key="blame.path" :api="api" :ask="blame" :editor="editor" :is-dirty="isDirty" />
    <CodeSaid
      v-if="hasSaid"
      :key="`said:${path}`"
      :api="api"
      :ask="blame"
      :editor="editor"
      :file="path"
      :is-dirty="isDirty"
    />
    <CodeEdit :key="path" :api="api" :ask="blame" :editor="editor" :file="path" :is-dirty="isDirty" :save="save" />
    <CodeSense
      :key="`${blame.tree}:${path}`"
      :api="api"
      can-write
      :editor="editor"
      :file="path"
      :path="blame.path"
      :tree="blame.tree"
    />
  </FileEditor>
</template>
