import { route } from "~~/server/utils/route";
import { WrapAsk, type WrapAsked } from "~~/server/utils/wrap/ask";

export default route({ body: WrapAsk.Body }, ({ body }): Promise<WrapAsked> => WrapAsk.run(body));
