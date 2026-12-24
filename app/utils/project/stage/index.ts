import { chartOf } from "./chart";
import { fitOf, roomOf } from "./frame";
import { foldersOf, nameOf, readingOf, rulesOf, runningOf, voicesOf } from "./scene";

export type { ChartPlaces } from "./chart";
export type { Seat, Size } from "./frame";
export type { CastPlaces, FoldersPlaces } from "./scene";

/** Where everyone stands on each step of onboarding, so a step is a move and nobody leaves the screen. */
export const StagePlaces = { chartOf, fitOf, foldersOf, nameOf, readingOf, roomOf, rulesOf, runningOf, voicesOf };
