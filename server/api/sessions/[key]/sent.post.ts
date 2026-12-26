import z from "zod";
import { Sent } from "~~/server/utils/conversation/reach/sent";
import { Issues } from "~~/server/utils/issue/raise";
import { route, SessionKey } from "~~/server/utils/route";
import type { SentAnswer } from "~~/shared/types/conversation/sent";

const Body = z.object({ text: z.string().min(1) });

export default route({ key: SessionKey, body: Body }, ({ key, body: { text } }): SentAnswer => {
  const sent = Sent.take({ key, text });
  if (sent.isSent && sent.isRaised) Issues.reached(key, text);
  return sent;
});
