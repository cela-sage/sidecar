import z from "zod";
import type { BoardItem, TeamBoard, TeamTask } from "../../../shared/types/turn.ts";
import { ServerCall } from "../../client.ts";
import type { Run } from "./index.ts";

const Read = z.object({ board: z.custom<TeamBoard>(), names: z.record(z.string(), z.string()) });
const Claimed = z.object({ slug: z.string(), item: z.custom<BoardItem>() });

const noteOf = (task: TeamTask, isNext: boolean): string => {
  if (task.isVerifying) return "verifying";
  if (task.status === "pending" && !task.owner) return isNext ? "next" : "free";
  return "";
};

const WORD: Record<BoardItem["status"], string> = { pending: "todo ", in_progress: "doing", completed: "done " };

const printed = ({ tasks }: TeamBoard, names: Record<string, string>): string[] => {
  const nextId = tasks.find((one) => one.status === "pending" && !one.owner)?.id;
  return tasks.map((task) => {
    const who = task.owner ? (names[task.owner] ?? task.owner) : "";
    return [`#${task.id}`, WORD[task.status], task.subject, who, noteOf(task, task.id === nextId)].filter(Boolean).join("  ");
  });
};

const board = async ({ slug, values, address }: Run): Promise<number> => {
  const { board: read, names } = await ServerCall.onTask({
    slug,
    address,
    path: "/api/cli/board/read",
    fields: {},
    reply: Read,
  });
  if (values.json) {
    console.log(JSON.stringify(read));
    return 0;
  }
  const verified = read.tasks.filter((one) => one.status === "completed").length;
  console.log(read.tasks.length ? `${verified} of ${read.tasks.length} verified` : "no tasks yet");
  for (const line of printed(read, names)) console.log(line);
  return 0;
};

const claim = async ({ slug, words: [id], address }: Run): Promise<number> => {
  const { item } = await ServerCall.onTask({
    slug,
    address,
    path: "/api/cli/board/claim",
    fields: id ? { id: id.replace(/^#/, "") } : {},
    reply: Claimed,
    isOnce: true,
  });
  console.log(`claimed #${item.id} ${item.subject}`);
  return 0;
};

export const BoardVerbs = { board, claim };
