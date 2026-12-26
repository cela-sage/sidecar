import { sep } from "node:path";
import { ArtifactLists } from "~~/lib/artifact/list.ts";
import { Sidecar } from "~~/lib/sidecar/paths.ts";
import { Documents } from "~~/server/db/documents.ts";
import { CatalogueNews } from "~~/server/utils/event/news/catalogue";
import { Board } from "~~/server/utils/board/file";
import { StoredComments } from "~~/server/utils/comment/store";
import { Faces } from "~~/server/utils/conversation/list/avatar";
import { keyOfJob, onJobsRead, stirJobs } from "~~/server/utils/conversation/list/jobs";
import { SessionNews } from "~~/server/utils/event/news/session";
import { boardsHome, isKey, jobsHome, registryHome } from "~~/server/utils/conversation/list/paths";
import { BackgroundNews } from "~~/server/utils/event/news/background";
import { LiveTurns } from "~~/server/utils/conversation/turn/live";
import { TurnStates } from "~~/server/utils/conversation/turn/state";
import { Watched } from "~~/server/utils/file/watch";
import { Seating } from "~~/server/utils/team/seating";
import { Tracked } from "~~/server/utils/tracked";
import { WEB_RECORDS } from "~~/server/utils/web/records";

// An agent writes its own files beside its job's state, and only the state says what the job does.
const onJob = (path: string): void => {
  const [job = "", file = "state.json"] = path.split(sep);
  if (!file.startsWith("state.json")) return;
  stirJobs();
  SessionNews.sweep.soon();
  if (isKey(job)) BackgroundNews.stir(keyOfJob(job));
};

const onList = (): void => {
  CatalogueNews.sweep.soon();
  SessionNews.sweep.soon();
};

const onTurned = ({ key }: { key: string }): void => {
  TurnStates.stir(key);
  SessionNews.sweep.soon();
};

/** Hears what Claude Code and the agents write, and has the news of each list looked at. */
export default defineNitroPlugin((nitro) => {
  LiveTurns.heard.on("turned", onTurned).on("missed", onTurned);
  const stops = [
    ...[BackgroundNews, CatalogueNews, SessionNews].map(({ sweep }) => sweep.start()),
    Documents.follow([Faces.KIND, Seating.KIND], SessionNews.sweep.soon),
    Documents.follow([StoredComments.KIND, Tracked.KIND, WEB_RECORDS], CatalogueNews.sweep.soon),
    onJobsRead(SessionNews.sweep.soon),
    Watched.under(ArtifactLists.home(), onList),
    Watched.under(boardsHome(), (path) => TurnStates.stir(Board.keyAt(path))),
    Watched.under(jobsHome(), onJob),
    Watched.under(registryHome(), SessionNews.sweep.soon),
    Watched.under(Sidecar.artifacts(), CatalogueNews.sweep.soon),
  ];
  nitro.hooks.hook("close", () => {
    for (const stop of stops) stop();
  });
});
