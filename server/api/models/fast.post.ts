import z from "zod";
import { route } from "~~/server/utils/route";
import { Models } from "../../utils/model";
import type { FastModelReply } from "../../../shared/types/models";

const Message = z.object({ role: z.enum(["user", "assistant"]), text: z.string() });
const Unset = z.literal([null, 0, false, ""]); // external contract
const Body = z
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

export default route({ body: Body }, ({ body }): Promise<FastModelReply> => {
  return Models.fast(body);
});
