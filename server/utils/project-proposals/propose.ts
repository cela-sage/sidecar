import z from "zod";
import type { FolderRead, ProposedDomain } from "../../../shared/types/project-proposal.ts";
import { Agent } from "../models/agent.ts";

const OPUS_MS = 5 * 60_000;

const SYSTEM =
  'You divide a software project into domains, the areas of work each led by one Domain Lead. You get what was read in each of its folders. Answer in JSON Lines and nothing else, no code fence. The first line is {"summary":"<one sentence of at most twenty words on how this project divides>"}. Then one line per domain, {"name":"<one or two plain words>","note":"<what it covers, at most six words>","folders":["<folder name>"]}. A domain is an area of responsibility, not a folder, so folders that serve the same purpose share one. Every folder belongs to at least one domain. Propose as few domains as the work really needs: most projects have three, one that is a single piece of work has one, and none has more than six. Never propose teams.';

const Summary = z.object({ summary: z.string().min(1) });
const Domain = z.object({ name: z.string().min(1), note: z.string().default(""), folders: z.array(z.string()).default([]) });

export interface ProposeAsk {
  reads: FolderRead[];
  onSummary: (summary: string) => void;
  onDomain: (domain: ProposedDomain) => void;
}

const promptOf = (reads: FolderRead[]): string =>
  reads
    .filter((one) => one.digest)
    .map(({ name, digest, notes }) => `# ${name}\n${digest}${notes ? `\n${notes}` : ""}`)
    .join("\n\n");

const jsonOf = (line: string): unknown => {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
};

const run = async ({ reads, onSummary, onDomain }: ProposeAsk): Promise<void> => {
  let count = 0;
  await Agent.opusLines({
    effort: "xhigh",
    prompt: promptOf(reads),
    system: SYSTEM,
    timeoutMs: OPUS_MS,
    onLine: (line) => {
      const json = jsonOf(line);
      const summary = Summary.safeParse(json);
      if (summary.success) return onSummary(summary.data.summary);
      const domain = Domain.safeParse(json);
      if (!domain.success) return;
      count += 1;
      onDomain(domain.data);
    },
  });
  if (!count) throw new Error("Opus proposed no domains");
};

export const DomainProposal = { run };
