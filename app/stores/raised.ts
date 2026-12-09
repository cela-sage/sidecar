import type { ChannelSummary, Topics } from "~~/shared/types/events";

export const $raised = defineStore(() => {
  const summaries = ref<Record<string, ChannelSummary>>({});

  const slugs = computed(() => Object.entries(summaries.value).flatMap(([slug, one]) => (one.raised ? [slug] : [])));

  const load = async (): Promise<void> => {
    const summary = await $fetch<Record<string, ChannelSummary>>("/api/channels").catch(() => undefined);
    if (summary) summaries.value = summary;
  };

  const heard = ({ slug, ...one }: Topics["channel.changed"]): void => {
    summaries.value = { ...summaries.value, [slug]: one };
  };

  return { heard, load, slugs, summaries };
});
