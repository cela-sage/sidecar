export const MemoryPart = ["chosen", "promised", "learned", "alone"] as const;
export type MemoryPart = (typeof MemoryPart)[number];

export interface MemoryLine {
  id: string;
  part: MemoryPart;
  text: string;
  at: string;
  isByHand?: true;
  source?: string;
  who?: string;
}

export interface MemoryChange {
  id: string;
  part: MemoryPart;
  after?: string;
  text?: string;
}
