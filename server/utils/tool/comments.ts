import { stemOf } from "../../../lib/file.ts";
import { CommentsTool } from "../../../shared/utils/tool/index.ts";
import { Resolve } from "../artifact/slug.ts";
import { Threads } from "../comment/thread.ts";
import { ToolRuns } from "./bind.ts";

export const CommentsRuns = ToolRuns.bind(CommentsTool, {
  comments: ({ answers = [], page }, session) => {
    const path = Resolve.path(page, session || undefined);
    if (!answers.length) return Threads.render(Threads.read(path), stemOf(path));
    return Threads.answer(path, answers)
      .map(({ n, status }) => `#${n} is ${status === "resolved" ? "resolved" : "answered and still open"}`)
      .join("\n");
  },
});
