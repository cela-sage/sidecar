<script lang="ts" setup>
const review = $review();
</script>

<template>
  <ChromeAction
    icon="foldVertical"
    :is-on="review.isCompact"
    shape="inset"
    tip="Hide unchanged lines"
    @click="review.isCompact = !review.isCompact"
  />
  <ChromeAction
    icon="textWrap"
    :is-on="review.isWrapped"
    shape="inset"
    tip="Wrap long lines"
    @click="review.isWrapped = !review.isWrapped"
  />
</template>
