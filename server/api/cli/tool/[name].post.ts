import z from "zod";
import { route } from "~~/server/utils/route";
import { OwnTools } from "~~/server/utils/tool";
import type { CliTold } from "~~/shared/types/channel";
import { ToolName } from "~~/shared/utils/tool/name";

const Body = z.looseObject({ session: z.string() });

export default route({ name: z.enum(ToolName), body: Body }, async ({ name, body }): Promise<CliTold> => {
  const { session, ...input } = body;
  return { text: await OwnTools.run(name, { session, input }) };
});
