import { sendJsonLines } from "~~/server/utils/json-lines";
import { ScopeWriter } from "~~/server/utils/project/proposal/scope";
import type { ScopeLine } from "~~/shared/types/project";

export default defineEventHandler(async (event): Promise<void> => {
  const asked = await readValidatedBody(event, (raw) => ScopeWriter.Asked.parse(raw));
  await sendJsonLines<ScopeLine>(event, (options) => ScopeWriter.write({ asked, ...options }));
});
