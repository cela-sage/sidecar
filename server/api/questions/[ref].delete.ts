import { OpenQuestions } from "~~/server/utils/question/open";
import { Param, route } from "~~/server/utils/route";

export default route({ ref: Param }, ({ ref }): { closed: true } => {
  OpenQuestions.close(ref);
  return { closed: true };
});
