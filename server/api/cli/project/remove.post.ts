import { route } from "~~/server/utils/route";
import { Dismissal, type Dismissed } from "~~/server/utils/tasks/dismissal/run";

export default route({ body: Dismissal.Body }, ({ body }): Promise<Dismissed> => Dismissal.run("project", body));
