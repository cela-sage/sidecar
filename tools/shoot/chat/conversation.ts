import { Seed, type ShotState } from "../state.ts";

export const conversation: ShotState[] = [
  { id: "edits", screen: "Conversation", state: "A conversation with edits, at rest", path: `/c/${Seed.edits}` },
];
