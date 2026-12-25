import { route } from "~~/server/utils/route";
import { SleeperClean, type Cleaned } from "~~/server/utils/sleeper/clean";

export default route({ body: SleeperClean.Body }, ({ body }): Promise<Cleaned> => SleeperClean.run(body));
