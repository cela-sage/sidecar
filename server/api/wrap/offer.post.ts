import { ownRoute } from "~~/server/utils/route";
import { WrapUp } from "~~/server/utils/wrap";

export default ownRoute({}, (): Promise<void> => WrapUp.offer());
