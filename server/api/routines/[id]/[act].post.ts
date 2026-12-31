import z from "zod";
import { Param, ownRoute } from "~~/server/utils/route";
import { Routines } from "~~/server/utils/routine";
import { RoutineAct, type RoutineView } from "~~/shared/types/routine";

export default ownRoute({ id: Param, act: z.enum(RoutineAct) }, ({ id, act }): Promise<RoutineView> =>
  Routines.act(id, act),
);
