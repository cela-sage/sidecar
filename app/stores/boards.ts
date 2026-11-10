import type { BoardsRead, DomainBoard, TeamBoard } from "~~/shared/types/turn";

export const $boards = defineStore(() => {
  const events = useEvents();
  const all = shallowRef<Record<string, TeamBoard>>({});
  const domains = shallowRef<Record<string, DomainBoard>>({});
  const asked = ref<string>();

  const read = async (): Promise<void> => {
    const got = await $fetch<BoardsRead>("/api/boards").catch(() => undefined);
    if (!got) return;
    all.value = got.teams;
    domains.value = got.domains;
  };

  const heard = ({ data }: { data: { slug: string } }): void => {
    if (data.slug in all.value) void read();
  };

  const show = (slug: string): void => {
    asked.value = slug;
    $task().show({ slug });
  };

  void read();
  events.on("board.changed", () => void read());
  events.on("domain-board.changed", () => void read());
  events.on("channel.changed", heard);
  events.onReady(() => void read());

  return { all, asked, domains, read, show };
});
