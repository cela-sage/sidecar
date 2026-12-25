import { TurnBus } from "~~/server/utils/conversation/turn/bus";
import { Owed } from "~~/server/utils/conversation/reach/owed";
import { PermissionDialog } from "~~/server/utils/permission/dialog";
import { route, SessionKey } from "~~/server/utils/route";

export default route({ key: SessionKey, body: TurnBus.Edge }, ({ key, body }): void => {
  TurnBus.edge(key, body);
  if (body.turn !== false) return;
  Owed.ended(key, body.at);
  PermissionDialog.turnEnded(key);
});
