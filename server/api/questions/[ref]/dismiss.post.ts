import { OpenQuestions } from "~~/server/utils/question/open";
import { Param, ownRoute } from "~~/server/utils/route";

export default ownRoute({ ref: Param }, ({ ref }): { dismissed: true } => {
  OpenQuestions.dismiss(ref);
  return { dismissed: true };
});
