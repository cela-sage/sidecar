import z from "zod";
import { filled } from "../../../../shared/utils/filled.ts";
import { ProjectEdit } from "../edit.ts";
import { ProjectProposals } from "./index.ts";
import type { ScopeWriting } from "./scope.ts";

const Body = z.object({
  level: z.enum(["project", "domain", "team"]),
  name: z.string().trim().min(1),
  home: z.string().optional(),
  project: z.string().default(""),
  folders: z.array(ProjectEdit.Path).max(64),
  proposal: z.string().optional(),
  current: ProjectProposals.Current,
  gone: ProjectProposals.Gone,
  change: z.object({ told: z.string().trim().min(1).max(4000), text: z.string() }).optional(),
});

const of = ({ proposal, ...asked }: z.infer<typeof Body>): ScopeWriting => ({
  ...asked,
  ...filled({ reads: proposal ? ProjectProposals.readsOf(proposal) : undefined }),
});

export const ScopeAsked = { Body, of };
