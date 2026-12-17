import { FRAMED_CHANNEL } from "./protocol.ts";
import type { FramedSaid } from "./said.ts";

export const say = (said: FramedSaid): void => parent.postMessage({ ...said, channel: FRAMED_CHANNEL }, "*");

export const framing = { fit: false, isGreeted: false };
