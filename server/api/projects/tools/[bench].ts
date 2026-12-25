import { ProjectBench } from "~~/server/utils/project/bench";
import { Param, route } from "~~/server/utils/route";

export default route({ bench: Param }, ({ bench, event }): Promise<Response> =>
  ProjectBench.answer(bench, toWebRequest(event)),
);
