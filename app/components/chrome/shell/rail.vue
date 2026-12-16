<script lang="ts" setup>
import { IconButton, type RailItem, type Side, Tooltip } from "@cela/design";

export interface NamedRailItem extends RailItem {
  kbd?: string;
}

const {
  bottom = [],
  items,
  label,
  side,
} = defineProps<{ bottom?: NamedRailItem[]; items: NamedRailItem[]; label: string; side: Side }>();
const emit = defineEmits<{ select: [item: NamedRailItem] }>();
</script>

<!-- Rail's own markup, because Rail draws its buttons itself and Ink names an icon button with a Tooltip around it. -->
<template>
  <nav :aria-label="label" class="ink-rail">
    <template v-for="(group, index) in [items, bottom]" :key="index">
      <span v-if="index" class="ink-rail__gap" />
      <span v-for="item in group" :key="item.id ?? item.label" class="ink-rail__item">
        <Tooltip :kbd="item.kbd" :label="item.label" :side="side">
          <IconButton
            :current="item.current"
            :icon="item.icon"
            :label="item.label"
            :pressed="item.pressed"
            @click="emit('select', item)"
          />
        </Tooltip>
        <span v-if="item.count" class="ink-rail__count">{{ item.count }}</span>
      </span>
    </template>
  </nav>
</template>
