import z from "zod";
import type { RuleAddress } from "../../../lib/sidecar/rules.ts";
import type { RuleAnswer } from "../../../shared/types/project-proposal.ts";
import type { Project } from "../../../shared/types/task.ts";
import { Agent } from "../models/agent.ts";
import { RuleStacks } from "./stack.ts";

const LAYER_CHARS = 20_000;
const TIMEOUT_MS = 60_000;
const SYSTEM =
  "You answer one question as the agent whose rules you are given, as that agent would if asked at the start of its work. Answer only from the layers given, in at most three plain sentences. Never invent a rule, and if the layers do not say, say that. End with a last line of exactly FROM: and the numbers of the layers you used, comma separated, or FROM: none.";

const Asked = z.object({
  question: z.string().trim().min(1).max(500),
  domain: z.string().min(1).optional(),
  team: z.string().min(1).optional(),
});

type Asked = z.infer<typeof Asked>;

const answerOf = (reply: string): { answer: string; numbers: number[] } => {
  const lines = reply.trim().split("\n");
  const last = lines.at(-1) ?? "";
  const isFrom = /^FROM:/i.test(last);
  const numbers = isFrom ? (last.match(/\d+/g) ?? []).map(Number) : [];
  return { answer: (isFrom ? lines.slice(0, -1) : lines).join("\n").trim(), numbers };
};

const ask = async (project: Project, { question, ...level }: Asked): Promise<RuleAnswer> => {
  const address: RuleAddress = { project: project.key, ...level };
  const { rows, seat } = RuleStacks.of(project, address);
  const layers = rows.flatMap((row, at) =>
    row.isLoaded && row.text.trim()
      ? [`# Layer ${at + 1}, ${row.name} (${row.who})\n\n${row.text.slice(0, LAYER_CHARS)}`]
      : [],
  );
  const reply = await Agent.haiku({
    effort: "medium",
    prompt: `You are ${seat}. These are your layers:\n\n${layers.join("\n\n")}\n\nQuestion: ${question}\n\nWhich layers hold the answer? Name them on the FROM: line.`,
    system: SYSTEM,
    timeoutMs: TIMEOUT_MS,
  });
  const { answer, numbers } = answerOf(reply);
  return {
    question,
    answer,
    seat,
    from: numbers.flatMap((n) => {
      const row = rows[n - 1];
      return row ? [{ n, name: row.name, who: row.who }] : [];
    }),
  };
};

export const RuleAsk = { Asked, ask };
