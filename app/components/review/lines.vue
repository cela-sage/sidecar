<script lang="ts" setup>
const { isCompact, isWrapped } = useReview();
</script>

<template>
  <ChromeAction
    icon="foldVertical"
    :is-on="isCompact"
    shape="inset"
    tip="Hide unchanged lines"
    @click="isCompact = !isCompact"
  />
  <ChromeAction
    icon="textWrap"
    :is-on="isWrapped"
    shape="inset"
    tip="Wrap long lines"
    @click="isWrapped = !isWrapped"
  />
</template>
