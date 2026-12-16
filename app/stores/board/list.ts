import type { BoardsRead, DomainBoard, TeamBoard } from "~~/shared/types/board";

export const $boards = defineStore(() => {
  const events = useEvents();
  const all = shallowRef<Record<string, TeamBoard>>({});
  const domains = shallowRef<Record<string, DomainBoard>>({});
  const asked = ref<string>();
  const team = ref<string>();

  let reading: Promise<void> | undefined;
  let isStale = false;

  const fetchAll = async (): Promise<void> => {
    const got = await $fetch<BoardsRead>("/api/boards").catch(() => undefined);
    if (!got) return;
    all.value = got.teams;
    domains.value = got.domains;
  };

  // A restart sends a burst of board events, and each read builds every team's board, so a burst costs one read after the one in flight.
  const read = (): Promise<void> => {
    if (reading) {
      isStale = true;
      return reading;
    }
    reading = fetchAll().finally(() => {
      reading = undefined;
      if (!isStale) return;
      isStale = false;
      void read();
    });
    return reading;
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

  return { all, asked, domains, read, show, team };
});
