import z from "zod";
import { Refusal } from "~~/lib/refusal";
import { Projects } from "~~/server/utils/project";
import { SetUpTalk } from "~~/server/utils/project/proposal/talk";
import { ownRoute, Param } from "~~/server/utils/route";

export default ownRoute({ key: Param, body: z.object({ talk: z.array(SetUpTalk.Said) }) }, ({ key, body }): void => {
  const project = Projects.find(key);
  if (!project) throw new Refusal(`no project '${key}'`, 2);
  SetUpTalk.keep({ project, talk: body.talk });
});
