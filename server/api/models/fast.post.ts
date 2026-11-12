import z from "zod";
import { Models } from "../../utils/models";
import type { FastModelReply } from "../../../shared/types/models";

const Message = z.object({ role: z.enum(["user", "assistant"]), text: z.string() });
const Unset = z.literal([null, 0, false, ""]); // external contract
const Request = z
  .object({
    task: z.enum(["edit", "tune", "answer", "chat"]),
    instruction: z.string().refine((text) => !!text.trim()),
    selection: z.string(),
    context: z.union([z.string(), Unset]).optional(),
    history: z.union([z.array(Message), Unset]).optional(),
  })
  .refine(({ task, context }) => task !== "tune" || (typeof context === "string" && !!context.trim()))
  .transform(({ context, history, ...rest }) => ({
    ...rest,
    ...(context ? { context } : {}),
    ...(history ? { history } : {}),
  }));

export default defineEventHandler(async (event): Promise<FastModelReply> => {
  const request = Request.safeParse(await readBody(event));
  if (!request.success) throw createError({ statusCode: 400, statusMessage: "Invalid request body" });
  return Models.fast(request.data);
});
