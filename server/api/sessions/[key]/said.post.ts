import z from "zod";
import { SentMessages } from "~~/server/utils/conversation/turn/message";
import { route, SessionKey } from "~~/server/utils/route";
import type { MessageTaken } from "~~/shared/types/conversation";

export default route({ key: SessionKey, body: z.unknown() }, ({ key, body }): Promise<MessageTaken> =>
  SentMessages.take(key, body),
);
