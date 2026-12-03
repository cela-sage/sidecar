<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import { useThrottleFn } from "@vueuse/core";
import type { OnboardReport, ProjectProposal, ProposedDomain } from "~~/shared/types/project-proposal";

const LISTEN_MS = 150;

const { project: key } = defineProps<{ project: string }>();

const flow = $projectFlow();
const task = $task();
const events = useEvents();
const proposal = ref<ProjectProposal>();
const report = ref<OnboardReport>();
const emojis = ref<Record<string, string>>({});
const homes = ref<Record<string, string>>({});
const picking = ref<{ anchor: HTMLElement; name: string }>();
const refusal = ref<string>();
const isApplying = ref(false);
const used = ref<number>();

const name = computed(() => task.projects.find((one) => one.key === key)?.name ?? key);
const phase = computed(() => proposal.value?.phase ?? "reading");
const isReady = computed(() => phase.value === "ready");
const domains = computed(() => proposal.value?.domains ?? []);
const teams = computed(() => proposal.value?.teams ?? []);
const strays = computed(() => teams.value.filter((one) => one.isStray));
const writtenCount = computed(() => {
  const rule = proposal.value?.rule.state === "drafted" ? 1 : 0;
  return rule + [...domains.value, ...teams.value].filter((one) => one.scope).length;
});
const drafts = computed(() => report.value?.written.length ?? 0);

const failReasonOf = (error: unknown, fallback: string): void => {
  refusal.value = failReason(error) ?? fallback;
};

const start = async (): Promise<void> => {
  refusal.value = undefined;
  proposal.value = await $fetch<ProjectProposal>(`/api/projects/${encodeURIComponent(key)}/onboard`, {
    method: "POST",
  }).catch((error: unknown) => {
    failReasonOf(error, "The proposal did not start.");
    return undefined;
  });
};

const load = useThrottleFn(
  async (): Promise<void> => {
    const id = proposal.value?.id;
    if (!id) return;
    const read = await $fetch<ProjectProposal>(`/api/projects/proposals/${encodeURIComponent(id)}`).catch(
      () => undefined,
    );
    if (read) proposal.value = read;
  },
  LISTEN_MS,
  true,
);

const retry = async (): Promise<void> => {
  const id = proposal.value?.id;
  if (!id) return start();
  proposal.value = await $fetch<ProjectProposal>(`/api/projects/proposals/${encodeURIComponent(id)}/retry`, {
    method: "POST",
  });
};

const emojiOf = (domain: ProposedDomain): string | undefined => emojis.value[domain.name] ?? domain.emoji;

const openPicker = (event: MouseEvent, domain: ProposedDomain): void => {
  if (event.currentTarget instanceof HTMLElement) picking.value = { anchor: event.currentTarget, name: domain.name };
};

const pickEmoji = (emoji: string): void => {
  if (picking.value) emojis.value = { ...emojis.value, [picking.value.name]: emoji };
  picking.value = undefined;
};

const homeOf = (slug: string, proposed?: string): string => homes.value[slug] ?? proposed ?? "";

const setHome = (slug: string, event: Event): void => {
  if (event.target instanceof HTMLSelectElement) homes.value = { ...homes.value, [slug]: event.target.value };
};

const apply = async (): Promise<void> => {
  if (!proposal.value) return;
  isApplying.value = true;
  refusal.value = undefined;
  const body = { id: proposal.value.id, emojis: emojis.value, homes: homes.value };
  report.value = await $fetch<OnboardReport>(`/api/projects/${encodeURIComponent(key)}/onboard`, {
    body,
    method: "POST",
  }).catch((error: unknown) => {
    failReasonOf(error, "It was not applied.");
    return undefined;
  });
  isApplying.value = false;
  if (report.value) await task.readTasks();
};

const useAll = async (): Promise<void> => {
  try {
    await $fetch(`/api/projects/${encodeURIComponent(key)}/rule`, { body: { useAll: true }, method: "PUT" });
    used.value = drafts.value;
  } catch (error: unknown) {
    failReasonOf(error, "The drafts were not used.");
  }
};

events.on("proposal.changed", ({ data }) => {
  if (data.id === proposal.value?.id) void load();
});

onMounted(start);
</script>

<template>
  <ProjectFrame :title="`Onboard ${name} again`" @close="flow.close()">
    <div class="scroll">
      <div class="column">
        <template v-if="report">
          <div class="said">
            <h2 class="h2">{{ name }} is onboarded again</h2>
            <p class="sub">
              Each new document is a draft in its channel's Scope, and no agent loads it until you use it.
            </p>
          </div>
          <div class="list" role="list">
            <div v-for="one in report.domainsOpened" :key="one.slug" class="row" role="listitem">
              <span class="title">{{ one.title }}</span
              ><span class="right">opened #{{ one.slug }}</span>
            </div>
            <div v-for="one in report.teamsMoved" :key="one.slug" class="row" role="listitem">
              <span class="title">#{{ one.slug }}</span
              ><span class="right">moved to {{ one.domain }}</span>
            </div>
            <div v-for="one in report.written" :key="`${one.level}${one.name}`" class="row" role="listitem">
              <span class="title">{{ one.name }}</span
              ><span class="right">{{ one.level }} draft written</span>
            </div>
            <div v-for="one in report.kept" :key="`kept${one.level}${one.name}`" class="row" role="listitem">
              <span class="title">{{ one.name }}</span
              ><span class="right">its saved {{ one.level }} rule kept</span>
            </div>
          </div>
          <p v-if="used !== undefined" class="sub">{{ plural(used, "draft") }} in use now.</p>
        </template>

        <template v-else>
          <div class="said">
            <h2 class="h2">{{ isReady ? "Everything it has stays" : "Reading what it has" }}</h2>
            <p class="sub">
              {{
                isReady
                  ? "Its folders, face, domains and teams are kept. Nothing below happens until you press Onboard."
                  : "Haiku reads the folders, workstreams and channels, then Opus xhigh writes the scope of every level."
              }}
            </p>
          </div>
          <ProjectReading v-if="!isReady" :phase="phase" :proposal="proposal" />
          <p v-if="proposal?.failure" data-state="error" role="alert">{{ proposal.failure }}</p>
          <div v-if="phase === 'failed'" class="acts"><Button size="sm" @click="retry">Retry</Button></div>

          <template v-if="isReady">
            <div class="group">
              <span class="eye mono-meta">Domains</span>
              <div class="list" role="list">
                <div v-for="domain in domains" :key="domain.name" class="row" role="listitem">
                  <Tooltip label="Change its emoji">
                    <button
                      class="emoji plain-button focusable"
                      type="button"
                      :aria-label="`The emoji of ${domain.name}`"
                      @click="openPicker($event, domain)"
                    >
                      {{ emojiOf(domain) }}
                    </button>
                  </Tooltip>
                  <span class="what">
                    <span class="title">{{ domain.name }}</span>
                    <span class="note">{{ domain.note }}</span>
                  </span>
                  <span class="right">{{ domain.word ? "kept" : "new" }}</span>
                </div>
              </div>
            </div>

            <div v-if="strays.length" class="group">
              <span class="eye mono-meta">Teams with no home</span>
              <div class="list" role="list">
                <div v-for="team in strays" :key="team.slug" class="row" role="listitem">
                  <span class="what"
                    ><span class="title">{{ team.title }}</span></span
                  >
                  <select
                    class="select"
                    :aria-label="`The home of ${team.title}`"
                    :value="homeOf(team.slug, team.home)"
                    @change="setHome(team.slug, $event)"
                  >
                    <option value="">No home yet</option>
                    <option v-for="domain in domains" :key="domain.name" :value="domain.name">{{ domain.name }}</option>
                  </select>
                </div>
              </div>
            </div>

            <p class="sub">
              {{ plural(writtenCount, "scope") }} written as drafts. A rule you already saved is kept as it is.
            </p>
          </template>
          <p v-if="refusal" data-state="error" role="alert">{{ refusal }}</p>
        </template>
      </div>
    </div>

    <LazyChannelEmojiPicker v-if="picking" :anchor="picking.anchor" @close="picking = undefined" @pick="pickEmoji" />

    <template #foot>
      <span class="grow" />
      <template v-if="report">
        <Button v-if="drafts && used === undefined" @click="useAll">Use every draft</Button>
        <Button @click="flow.close()">Done</Button>
      </template>
      <Button v-else :disabled="!isReady || isApplying" @click="apply">Onboard {{ name }}</Button>
    </template>
  </ProjectFrame>
</template>

<style scoped>
[data-state="message"] {
  @apply m-0 ink-text-body text-ink-secondary;
}

[data-state="message"][data-loading="true"] {
  @apply breathe;
}

[data-state="error"] {
  @apply m-0 ink-text-caption text-danger;
}

.scroll {
  @apply flex min-h-0 flex-1 justify-center overflow-y-auto px-6 pt-8 pb-4;
}

.column {
  @apply flex h-fit w-160 max-w-full flex-col gap-4.5;
}

.said {
  @apply flex flex-col gap-1.5;
}

.h2 {
  @apply m-0 ink-text-heading font-medium tracking-tight;
}

.sub {
  @apply m-0 ink-text-body text-pretty text-ink-secondary;
}

.group {
  @apply flex flex-col gap-1.5;
}

.eye {
  @apply text-ink-tertiary;
}

.list {
  @apply flex flex-col overflow-hidden rounded-lg border border-line;
}

.row {
  @apply flex min-h-11 items-center gap-2.5 border-t border-line px-3.5 py-1.5 first:border-t-0;
}

.emoji {
  @apply inline-flex size-8 flex-none items-center justify-center rounded-lg border border-line bg-surface-raised ink-text-body-lg leading-none;
}

.what {
  @apply flex min-w-0 flex-1 flex-col gap-px;
}

.title {
  @apply min-w-0 flex-1 truncate ink-text-body font-medium text-ink;
}

.note {
  @apply truncate ink-text-caption text-ink-secondary;
}

.right {
  @apply flex-none ink-text-meta text-ink-secondary;
}

.select {
  @apply h-8 flex-none rounded-lg border border-line-strong bg-surface px-2 ink-text-caption font-medium text-ink;
}

.acts {
  @apply flex items-center gap-2;
}

.grow {
  @apply flex-1;
}
</style>
