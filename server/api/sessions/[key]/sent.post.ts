import z from "zod";
import { Sent } from "~~/server/utils/conversation/reach/sent";
import { route, SessionKey } from "~~/server/utils/route";
import type { SentAnswer } from "~~/shared/types/conversation/sent";

const Body = z.object({ text: z.string().min(1) });

export default route({ key: SessionKey, body: Body }, ({ key, body: { text } }): SentAnswer =>
  Sent.take({ key, text }),
);
