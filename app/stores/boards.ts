import type { TeamBoard } from "~~/shared/types/turn";

export const $boards = defineStore(() => {
  const events = useEvents();
  const all = shallowRef<Record<string, TeamBoard>>({});

  const read = async (): Promise<void> => {
    const got = await $fetch<Record<string, TeamBoard>>("/api/boards").catch(() => undefined);
    if (got) all.value = got;
  };

  const heard = ({ data }: { data: { slug: string } }): void => {
    if (data.slug in all.value) void read();
  };

  void read();
  events.on("board.changed", () => void read());
  events.on("channel.changed", heard);
  events.onReady(() => void read());

  return { all, read };
});
