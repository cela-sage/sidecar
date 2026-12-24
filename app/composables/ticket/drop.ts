import type { Ref } from "vue";
import type { BoardColumnKey } from "~/utils/ticket/board";
import { TicketDrop } from "~/utils/ticket/drop";
import type { TaskMeta } from "~/utils/workstream/look";

export interface TicketCarry {
  aim: (event: DragEvent, to: BoardColumnKey) => void;
  carried: Ref<TaskMeta | undefined>;
  /** Why the last drop did nothing, on the column it was dropped on. */
  failure: Ref<{ column: BoardColumnKey; text: string } | undefined>;
  hot: Ref<BoardColumnKey | undefined>;
  land: (event: DragEvent, to: BoardColumnKey) => Promise<void>;
  leave: (event: DragEvent, to: BoardColumnKey) => void;
  lift: (event: DragEvent, meta: TaskMeta) => void;
  release: () => void;
  takes: (to: BoardColumnKey) => boolean;
}

export const useTicketDrop = (): TicketCarry => {
  const ticket = $ticket();
  const carried = ref<TaskMeta>();
  const hot = ref<BoardColumnKey>();
  const failure = ref<{ column: BoardColumnKey; text: string }>();

  const lift = (event: DragEvent, meta: TaskMeta): void => {
    carried.value = meta;
    failure.value = undefined;
    if (!event.dataTransfer) return;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", meta.slug);
  };

  const release = (): void => {
    carried.value = undefined;
    hot.value = undefined;
  };

  const takes = (to: BoardColumnKey): boolean => !!carried.value && !!TicketDrop.of(carried.value.task, to);

  const aim = (event: DragEvent, to: BoardColumnKey): void => {
    if (!takes(to)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    hot.value = to;
  };

  const leave = ({ currentTarget, relatedTarget }: DragEvent, to: BoardColumnKey): void => {
    const isInside =
      currentTarget instanceof Node && relatedTarget instanceof Node && currentTarget.contains(relatedTarget);
    if (!isInside && hot.value === to) hot.value = undefined;
  };

  const land = async (event: DragEvent, to: BoardColumnKey): Promise<void> => {
    const meta = carried.value;
    const drop = meta && TicketDrop.of(meta.task, to);
    release();
    if (!meta || !drop) return;
    event.preventDefault();
    const text =
      drop.does === "start" ? await ticket.start(meta) : await ticket.move({ slug: meta.slug, state: drop.state });
    if (text) failure.value = { column: to, text };
  };

  return { aim, carried, failure, hot, land, leave, lift, release, takes };
};
