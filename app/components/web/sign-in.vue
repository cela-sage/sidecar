<script lang="ts" setup>
import { Button, ErrorLine, Tooltip } from "@cela/design";

const { copy, decline, failure, host, isBlocked, isCopying, open, openSettings } = useChromeSignIn();
</script>

<template>
  <Transition name="grow">
    <aside v-if="host" aria-label="Sign in with Chrome's cookies" class="ask" data-region="chrome-sign-in">
      <div class="row">
        <div class="words">
          <p class="question">Already signed in to {{ host }} in Chrome?</p>
          <ErrorLine v-if="failure" :text="failure" />
          <p v-else class="what">
            This copies your cookies for all sites. They stay on this Mac, and macOS asks for your password first.
          </p>
        </div>
        <div class="answers">
          <Tooltip label="You can import them later in Settings">
            <Button :disabled="isCopying" size="sm" variant="ghost" @click="decline">No thanks</Button>
          </Tooltip>
          <template v-if="failure">
            <Button size="sm" @click="copy">Try again</Button>
            <Button v-if="isBlocked" size="sm" variant="primary" @click="openSettings">Open Full Disk Access</Button>
            <Button v-else size="sm" variant="primary" @click="open">Open in Chrome</Button>
          </template>
          <Button v-else :disabled="isCopying" size="sm" @click="copy">
            {{ isCopying ? "Waiting for macOS…" : "Sign in with my Chrome cookies" }}
          </Button>
        </div>
      </div>
    </aside>
  </Transition>
</template>

<style scoped>
.ask {
  @apply @container/ask flex-none border-b border-line bg-surface;
}

.row {
  @apply flex items-center gap-4 px-4 py-3;
}

.words {
  @apply flex min-w-0 flex-1 flex-col gap-0.5;
}

.question {
  @apply m-0 ink-text-small-strong text-ink;
}

.what {
  @apply m-0 ink-text-small text-pretty text-ink-secondary;
}

.answers {
  @apply flex flex-none items-center gap-1;
}

@container ask (max-width: 40rem) {
  .row {
    @apply flex-col items-stretch gap-2.5;
  }

  .answers {
    @apply justify-end;
  }
}

.grow-enter-active,
.grow-leave-active {
  @apply overflow-hidden transition-[height,opacity] duration-base ease-out motion-reduce:transition-none;
  interpolate-size: allow-keywords;
}

.grow-enter-from,
.grow-leave-to {
  @apply h-0 opacity-0;
}
</style>
