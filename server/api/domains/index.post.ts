import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Domains } from "~~/server/utils/project/domain";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = z.object({ name: z.string(), project: z.string().min(1) });

export default defineEventHandler(async (event): Promise<{ slug: string }> => {
  OwnPage.demand(event);
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    return { slug: Domains.open(asked).slug };
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
