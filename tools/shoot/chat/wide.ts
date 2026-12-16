import { SeedTwo, type ShotState } from "../state.ts";
import type { Step } from "../step.ts";

const CODE = '[data-region="conversation"] .ink-scroll-edge-x';
const TABLE = '[data-region="conversation"] .ink-table__scroll';

const inReply = ({ id, state, steps }: { id: string; state: string; steps: Step[] }): ShotState => ({
  id,
  screen: "Conversation",
  seed: "two",
  state,
  path: `/c/${SeedTwo.invoices}`,
  steps,
});

// The second seed's reply about invoices: a code block and a table wider than the column, and a task list.
export const wide: ShotState[] = [
  inReply({
    id: "code-block-wide",
    state: "A code block wider than the column, at rest",
    steps: [{ do: "hover", at: CODE }],
  }),
  inReply({
    id: "code-block-wide-scrolled",
    state: "That code block scrolled sideways, both its edges showing",
    steps: [
      { do: "hover", at: CODE },
      { do: "scroll", at: `${CODE} > *`, axis: "x", to: 300 },
    ],
  }),
  inReply({ id: "table-wide", state: "A table wider than the column, at rest", steps: [{ do: "hover", at: TABLE }] }),
  inReply({
    id: "table-wide-scrolled",
    state: "That table scrolled sideways to its end",
    steps: [
      { do: "hover", at: TABLE },
      { do: "scroll", at: TABLE, axis: "x", to: "end" },
    ],
  }),
  inReply({
    id: "task-list",
    state: "A written task list, one done and two open",
    steps: [{ do: "hover", at: '[data-region="conversation"] .task-list-item-checkbox' }],
  }),
];
