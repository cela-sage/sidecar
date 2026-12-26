import { SidecarConfig } from "~~/lib/config";
import { route } from "~~/server/utils/route";
import { ConfigSwitch } from "~~/shared/types/config";

export default route({ body: ConfigSwitch }, ({ body: { isOn } }): ConfigSwitch => {
  SidecarConfig.write({ macNotices: isOn });
  return { isOn };
});
