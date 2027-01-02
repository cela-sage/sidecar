<script lang="ts" setup>
import { Syntax, SyntaxRoles } from "@cela/design/syntax";

interface Part {
  text: string;
  color?: string;
}

const { language, text } = defineProps<{ text: string; language?: string }>();

const lines = shallowRef<Part[][]>([]);

// A line of a Vue file doesn't say which part of it it stood in, so that is told by how it begins.
const openingOf = (line: string): string => {
  if (/^\s*(?:<|\{\{)/.test(line)) return "<template>";
  return /^\s*(?:[:@#]|v-|[\w-]+=")/.test(line) ? "<template><a" : '<script lang="ts">';
};

watch(
  () => [text, language] as const,
  async ([code, named]) => {
    const rows = code.split("\n");
    lines.value = rows.map((row) => [{ text: row }]);
    if (!named || !Syntax.languages.includes(named)) return;
    const grammar = await Syntax.load(named);
    if (code !== text) return;
    let state = named === "vue" ? grammar.read(openingOf(code)).state : undefined;
    lines.value = rows.map((row) => {
      const read = grammar.read(row, state);
      state = read.state;
      return read.tokens.map(({ at, role }, index) => ({
        text: row.slice(at, read.tokens[index + 1]?.at),
        ...(role === "text" || role === "name" ? {} : { color: `var(--${SyntaxRoles.colorOf(role)})` }),
      }));
    });
  },
  { immediate: true },
);
</script>

<template>
  <code class="text">
    <template v-for="(line, at) in lines" :key="at">
      <br v-if="at" />
      <span v-for="(part, index) in line" :key="index" :style="{ color: part.color }">{{ part.text }}</span>
    </template>
  </code>
</template>

<style scoped>
.text {
  @apply ink-text-code whitespace-pre-wrap;
}
</style>
