import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { LookColor } from "../../../shared/types/look.ts";
import { filled } from "../../../shared/utils/filled.ts";
import type { Drawing } from "../../../shared/utils/look/outfit.ts";
import { mintId } from "../../../shared/utils/text.ts";
import { Agent } from "../model/agent.ts";
import { LeadBlocks, type LeadBlock } from "./block.ts";
import { LeadBriefs } from "./brief.ts";
import { LeadSheets } from "./sheet.ts";

interface Job {
  /** What the lead runs. */
  runs: string;
  signal?: AbortSignal;
}

export interface Sketching extends Job {
  /** What it wears, which the user's words can be about. */
  now?: Omit<Drawing, "id">;
  offered?: string[];
  onDrawing: (drawing: Drawing, awaited: number) => void;
  told?: string;
}

export interface Reviewing extends Job {
  color: LookColor;
  drawings: Drawing[];
}

export interface Reviewed {
  best?: string;
  better: Drawing[];
}

const COUNT = 4;
const TIMEOUT_MS = 4 * 60_000;
const ID_CHARS = 6;

const countOf = (told?: string): number => (told ? 1 : COUNT);

const runsOf = ({ note, title }: { note?: string; title: string }): string => (note ? `${title}. ${note}` : title);

const sketch = async ({ now, offered = [], onDrawing, runs, signal, told }: Sketching): Promise<Drawing[]> => {
  const count = countOf(told);
  const drawings: Drawing[] = [];
  const land = ({ object, wear }: LeadBlock): void => {
    if (drawings.length === count) return;
    const one = { id: mintId(ID_CHARS), object, wear };
    drawings.push(one);
    onDrawing(one, count - drawings.length);
  };
  await Agent.opusLines({
    effort: "medium",
    onLine: LeadBlocks.reader(land),
    prompt: LeadBriefs.askOf({ count, offered, runs, ...filled({ now: now && LeadBlocks.textOf(now), told }) }),
    system: LeadBriefs.SYSTEM,
    timeoutMs: TIMEOUT_MS,
    ...filled({ signal }),
  });
  if (!drawings.length) throw new Error("Claude drew nothing");
  return drawings;
};

const looked = async ({ color, drawings, runs, signal }: Reviewing): Promise<string> => {
  const dir = mkdtempSync(join(tmpdir(), "sidecar-look-"));
  const path = join(dir, "leads.png");
  try {
    writeFileSync(path, await LeadSheets.picture({ color, wears: drawings.map(({ wear }) => wear) }));
    const faults = await Promise.all(drawings.map(({ wear }) => LeadSheets.faultsOf(wear)));
    return await Agent.opus({
      cwd: dir,
      effort: "medium",
      prompt: LeadBriefs.reviewOf({
        blocks: drawings.map(LeadBlocks.textOf),
        faults: faults.flatMap((found, n) => found.map((fault) => `Of number ${n + 1}, ${fault}`)),
        picture: path,
        runs,
      }),
      system: LeadBriefs.SYSTEM,
      timeoutMs: TIMEOUT_MS,
      tools: ["Read"],
      ...filled({ signal }),
    });
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
};

/** Sprout sees its own drawings and draws the weak ones again. Where that fails, they stay as they are. */
const review = async (asked: Reviewing): Promise<Reviewed> => {
  const { drawings, signal } = asked;
  const answer = await looked(asked).catch((error: unknown) => {
    if (!signal?.aborted) console.error("[look] the drawings were not looked at again", error);
    return "";
  });
  const better = LeadBlocks.allIn(answer).flatMap(({ n = 0, object, wear }) => {
    const was = drawings[n - 1];
    return was ? [{ id: was.id, object, wear }] : [];
  });
  const best = drawings[(LeadBlocks.bestIn(answer) ?? 1) - 1] ?? drawings[0];
  return { better, ...filled({ best: best?.id }) };
};

const improved = (one: Drawing, better: Drawing[]): Drawing => better.find(({ id }) => id === one.id) ?? one;

export const LeadArt = { countOf, improved, review, runsOf, sketch };
