<script lang="ts" setup generic="Id extends string">
import { Tabs } from "@cela/design";

export interface SheetTab<T extends string> {
  id: T;
  label: string;
  count: number;
}

const { label, tabs } = defineProps<{ label: string; tabs: SheetTab<Id>[] }>();
const picked = defineModel<Id>({ required: true });
</script>

<template>
  <Tabs v-model="picked" :label="label" :tabs="tabs" />
</template>
