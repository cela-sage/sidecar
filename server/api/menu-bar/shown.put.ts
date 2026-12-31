import { MenuBar } from "~~/server/utils/menu-bar";
import { route } from "~~/server/utils/route";
import { ConfigSwitch } from "~~/shared/types/config";

export default route({ body: ConfigSwitch }, ({ body }): ConfigSwitch => {
  MenuBar.show(body);
  return body;
});
