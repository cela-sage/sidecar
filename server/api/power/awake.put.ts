import { Power } from "~~/server/utils/power";
import { route } from "~~/server/utils/route";
import { ConfigSwitch } from "~~/shared/types/config";

export default route({ body: ConfigSwitch }, ({ body }): ConfigSwitch => {
  Power.setAwake(body);
  return body;
});
