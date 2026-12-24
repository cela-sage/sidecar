import type { DomainBoard, TeamBoard } from "~~/shared/types/board";

export const $boards = defineStore(() => {
  const events = useEvents();
  const { data: boards, refresh } = useApi(api.board.list, {
    default: () => ({ domains: {}, teams: {} }),
    immediate: false,
  });
  const all = computed((): Record<string, TeamBoard> => boards.value.teams);
  const domains = computed((): Record<string, DomainBoard> => boards.value.domains);
  const asked = ref<string>();
  const team = ref<string>();

  let reading: Promise<unknown> | undefined;
  let isStale = false;

  // A restart sends a burst of board events, and each read builds every team's board, so a burst costs one read after the one in flight.
  const read = (): Promise<unknown> => {
    if (reading) {
      isStale = true;
      return reading;
    }
    reading = refresh().finally(() => {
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

  void read();
  events.on("board.changed", () => void read());
  events.on("domain-board.changed", () => void read());
  events.on("channel.changed", heard);
  events.onReady(() => void read());

  return { all, asked, domains, read, team };
});
