import type { Ref } from "vue";
import type { TicketMove } from "~/stores/ticket";
import { TicketBoard, type BoardColumnKey } from "~/utils/ticket/board";
import type { TaskMeta } from "~/utils/workstream/look";
import type { Tester } from "~~/shared/types/workstream/state";

export interface TicketDropOptions {
  /** Opens the testers' pick a drop on todo waits for. */
  ask: () => void;
  close: () => void;
}

export interface TicketDrop {
  aim: (event: DragEvent, to: BoardColumnKey) => void;
  carried: Ref<TaskMeta | undefined>;
  /** A failed drop's sentence and the column whose head shows it, until the next drop. */
  failure: Ref<{ column: BoardColumnKey; text: string } | undefined>;
  hot: Ref<BoardColumnKey | undefined>;
  land: (event: DragEvent, to: BoardColumnKey) => Promise<void>;
  leave: (event: DragEvent, to: BoardColumnKey) => void;
  lift: (event: DragEvent, meta: TaskMeta) => void;
  release: () => void;
  settle: () => void;
  takes: (to: BoardColumnKey) => boolean;
  toTodo: (testing: Tester[]) => Promise<void>;
}

// A card carried across the board's columns, and the drop that moves its ticket or says why it did not.
export const useTicketDrop = ({ ask, close }: TicketDropOptions): TicketDrop => {
  const ticket = $ticket();
  const carried = ref<TaskMeta>();
  const hot = ref<BoardColumnKey>();
  const asking = ref<TaskMeta>();

  const lift = (event: DragEvent, meta: TaskMeta): void => {
    carried.value = meta;
    if (!event.dataTransfer) return;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", meta.slug);
  };

  const release = (): void => {
    carried.value = undefined;
    hot.value = undefined;
  };

  const takes = (to: BoardColumnKey): boolean => !!carried.value && !!TicketBoard.dropOf(carried.value, to);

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

  const settle = (): void => {
    close();
    asking.value = undefined;
  };

  const failure = ref<{ column: BoardColumnKey; text: string }>();

  const moveTo = async (column: BoardColumnKey, move: TicketMove): Promise<void> => {
    const text = await ticket.move(move);
    if (text) failure.value = { column, text };
  };

  const toTodo = async (testing: Tester[]): Promise<void> => {
    const meta = asking.value;
    settle();
    if (meta) await moveTo("todo", { slug: meta.slug, state: "todo", testing });
  };

  const land = async (event: DragEvent, to: BoardColumnKey): Promise<void> => {
    const meta = carried.value;
    const drop = meta ? TicketBoard.dropOf(meta, to) : undefined;
    release();
    if (!meta || !drop) return;
    event.preventDefault();
    failure.value = undefined;
    if (drop.refusal) failure.value = { column: to, text: drop.refusal };
    else if (drop.state !== "todo") await moveTo(to, { slug: meta.slug, state: drop.state });
    else {
      asking.value = meta;
      ask();
    }
  };

  return { aim, carried, failure, hot, land, leave, lift, release, settle, takes, toTodo };
};
