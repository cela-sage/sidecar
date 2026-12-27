import { Closing } from "~~/server/utils/closing";
import { ownRoute } from "~~/server/utils/route";

export default ownRoute({}, (): Promise<void> => Closing.close());
