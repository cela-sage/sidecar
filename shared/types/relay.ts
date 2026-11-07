export interface RelayRow {
  key: string;
  status: string;
  name: string;
  cwd: string;
  isSelf: boolean;
}

export type RelaySaid = "delivered" | "dropped" | "refused";

export type RelayOutcome =
  | { kind: "sent"; said: RelaySaid; row: RelayRow; woke: boolean }
  | { kind: "unmatched"; why: string; rows: RelayRow[] };
