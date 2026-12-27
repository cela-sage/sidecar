import { chartOf, listOf } from "./chart";
import { fitOf, roomOf } from "./frame";
import { foldersOf, nameOf, readingOf, rulesOf, runningOf, voicesOf } from "./scene";

export type { ChartPlaces } from "./chart";
export type { Room, Seat, Size } from "./frame";
export type { CastPlaces, FoldersPlaces } from "./scene";

export const StagePlaces = {
  chartOf,
  fitOf,
  foldersOf,
  listOf,
  nameOf,
  readingOf,
  roomOf,
  rulesOf,
  runningOf,
  voicesOf,
};
