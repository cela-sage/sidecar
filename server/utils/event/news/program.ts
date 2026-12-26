import * as Events from "../../../db/events.ts";
import { Host } from "../../../../lib/claude.ts";
import { Watched } from "../../file/watch.ts";
import { ClaudeRestarts } from "../../claude/restart.ts";
import { ClaudeSetups } from "../../claude/setup.ts";

const aim = Watched.each((path) => Watched.toward(path, changed));

const follow = (): void => aim(Host.places());

const changed = (): void => {
  follow();
  ClaudeSetups.sweep.soon();
  ClaudeRestarts.sweep.soon();
};

const keep = (): (() => void) => {
  follow();
  const unfollow = Events.follow(["setup.changed"], follow);
  return () => {
    unfollow();
    aim([]);
  };
};

export const ProgramNews = { keep };
