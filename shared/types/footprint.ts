export interface AgentFootprint {
  key: string;
  name: string;
  project?: string;
  bytes: number;
}

/** One reading of the memory Sidecar takes, in bytes, where `mac` is all the Mac has and the agents come largest first. */
export interface Footprint {
  at: number;
  bytes: number;
  mac: number;
  own: number;
  agents: AgentFootprint[];
  terminal?: number;
}
