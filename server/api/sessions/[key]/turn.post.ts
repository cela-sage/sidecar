import { Compaction } from "~~/server/utils/conversation/compact/compaction";
import { TurnStates } from "~~/server/utils/conversation/turn/state";
import { route, SessionKey } from "~~/server/utils/route";

export default route({ key: SessionKey, body: TurnStates.Post }, ({ key, body }): void => {
  TurnStates.heard(key, body);
  if (body.ended) Compaction.turnEnded(key);
});
