import type { ComingUp, RoutineAct, RoutineView } from "../types/routine.ts";
import { request, route } from "./request.ts";

export const routine = {
  coming: (): Promise<ComingUp> => request("/api/routines"),
  act: (id: string, how: RoutineAct): Promise<RoutineView> =>
    request(route`/api/routines/${id}/${how}`, { method: "POST" }),
};
