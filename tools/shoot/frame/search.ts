import type { ShotState } from "../state.ts";
import { At, Path } from "./at.ts";

export const search: ShotState[] = [
  {
    id: "search-open",
    screen: "Search",
    state: "Search panel open, empty",
    path: Path.chat,
    steps: [{ do: "click", at: At.search }],
  },
  {
    id: "search-key",
    screen: "Search",
    state: "Search panel opened with its key",
    path: Path.chat,
    steps: [{ do: "press", key: "Mod+Shift+F" }],
  },
  {
    id: "search-typed",
    screen: "Search",
    state: "Search panel with a query and its results",
    path: Path.chat,
    steps: [
      { do: "click", at: At.search },
      { do: "type", text: "sweep" },
      { do: "wait", ms: 2_000 },
    ],
  },
  {
    id: "search-kind",
    screen: "Search",
    state: "Search panel with a query, the next kind taken with Tab",
    path: Path.chat,
    steps: [
      { do: "click", at: At.search },
      { do: "type", text: "sweep" },
      { do: "wait", ms: 2_000 },
      { do: "press", key: "Tab" },
    ],
  },
  {
    id: "search-row-key",
    screen: "Search",
    state: "Search panel with a query, the second result reached with the arrow key",
    path: Path.chat,
    steps: [
      { do: "click", at: At.search },
      { do: "type", text: "sweep" },
      { do: "wait", ms: 2_000 },
      { do: "press", key: "ArrowDown" },
    ],
  },
  {
    id: "search-none",
    screen: "Search",
    state: "Search panel with a query that finds nothing",
    path: Path.chat,
    steps: [
      { do: "click", at: At.search },
      { do: "type", text: "qqqzzzxxjj" },
      { do: "wait", ms: 2_000 },
    ],
  },
];
