import { sep } from "node:path";
import { Board } from "~~/server/utils/board/file";
import { keyOfJob } from "~~/server/utils/conversation/list/jobs";
import { boardsHome, isKey, jobsHome } from "~~/server/utils/conversation/list/paths";
import { LiveTurns } from "~~/server/utils/conversation/turn/live";
import { TurnStates } from "~~/server/utils/conversation/turn/state";
import { BackgroundNews } from "~~/server/utils/event/news/background";
import { Watched } from "~~/server/utils/file/watch";

// An agent writes its own files beside its job's state, and only the state says what the job does.
const onJob = (path: string): void => {
  const [job = "", file = "state.json"] = path.split(sep);
  if (file.startsWith("state.json") && isKey(job)) BackgroundNews.stir(keyOfJob(job));
};

const onTurned = ({ key }: { key: string }): void => TurnStates.stir(key);

/** Hears what Claude Code and the agents write, and has what a conversation does looked at. */
export default defineNitroPlugin((nitro) => {
  LiveTurns.heard.on("turned", onTurned).on("missed", onTurned);
  const stops = [
    BackgroundNews.sweep.start(),
    Watched.under(boardsHome(), (path) => TurnStates.stir(Board.keyAt(path))),
    Watched.under(jobsHome(), onJob),
  ];
  nitro.hooks.hook("close", () => {
    for (const stop of stops) stop();
  });
});
