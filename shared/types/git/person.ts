import type { AgentFace } from "../conversation/status.ts";
import type { Role } from "../workstream/state.ts";

export interface GitPerson {
  key: string;
  cwd: string;
  isOnline: boolean;
  name?: string;
  face?: AgentFace;
  isAgent: boolean;
  role?: Role;
}

export interface GitCrew {
  me: string;
  people: GitPerson[];
}

export interface GitStander extends GitPerson {
  tip: string;
}

export interface GitStanding {
  lead: string;
  count: number;
  people: GitStander[];
}

export interface GitMaker {
  key: string;
  turn: number;
  name?: string;
  face?: AgentFace;
  isAgent: boolean;
  role?: Role;
}
