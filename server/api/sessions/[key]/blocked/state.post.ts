import z from "zod";
import { Blocked } from "~~/server/utils/permission/blocked";
import { Param, route } from "~~/server/utils/route";

const Body = z.object({
  words: z.string().min(1),
  state: z.enum(["approved", "retrying"]),
});

export default route({ key: Param, body: Body }, ({ key, body: { words, state } }): void => {
  Blocked.follow({ key, words, state });
});
