import { ownRoute } from "~~/server/utils/route";
import { WrapUp } from "~~/server/utils/wrap";
import { ConfigSwitch } from "~~/shared/types/config";

export default ownRoute({ body: ConfigSwitch }, ({ body: { isOn } }): void => WrapUp.setResuming(isOn));
