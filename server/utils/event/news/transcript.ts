import { Env } from "../../../../lib/env.ts";
import { Pace } from "../../../../lib/pace.ts";
import * as Events from "../../../db/events.ts";
import { LiveTurns } from "../../conversation/turn/live.ts";

const news = Pace.spaced({ apartMs: Env.news.transcriptMs, settleMs: Env.news.settleMs }, (key) =>
  Events.publish({ topic: "transcript.changed", key, data: { key } }),
);

const written = (key: string): void => {
  if (LiveTurns.isWatched(key)) news.soon(key);
};

/** Tells that a transcript grew, for a conversation some window has open. */
export const TranscriptNews = { left: news.drop, written };
