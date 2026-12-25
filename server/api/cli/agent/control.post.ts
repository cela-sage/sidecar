import { SessionControl, type Controlled } from "~~/server/utils/conversation/process/control";
import { route } from "~~/server/utils/route";

export default route({ body: SessionControl.Body }, ({ body }): Promise<Controlled> => SessionControl.run(body));
