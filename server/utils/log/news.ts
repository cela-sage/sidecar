import { HelperJob } from "../../../shared/utils/helper.ts";
import type { SidecarEvent, Topic, Topics } from "../../../shared/types/events.ts";
import { Log } from "../../../lib/log/index.ts";
import * as Events from "../../db/events.ts";
import { HelperStore } from "../helper/store.ts";
import { AgentLog } from "./agent.ts";
import { MessageLog } from "./message.ts";
import { SetupLog } from "./setup.ts";

type Heard = Extract<
  Topic,
  | "account.changed"
  | "claude.updated"
  | "conversation.changed"
  | "helper.changed"
  | "login.changed"
  | "message.landed"
  | "session.moved"
>;

let isSignedOut = false;

const signedOut = (now: boolean): void => {
  if (now === isSignedOut) return;
  isSignedOut = now;
  Log.note({ kind: "connection", what: "account", did: now ? "down" : "up" });
};

const HEARD: { [T in Heard]: (data: Topics[T]) => void } = {
  "account.changed": () => void SetupLog.tell(),
  "claude.updated": () => void SetupLog.tell(),
  "conversation.changed": AgentLog.changed,
  "helper.changed": ({ id }) => {
    const helper = HelperStore.of(id);
    if (helper && HelperJob.isHome(helper)) AgentLog.home(HelperJob.keyOf(helper));
  },
  "login.changed": ({ keys }) => signedOut(keys.length > 0),
  "message.landed": ({ key }) => MessageLog.read(key),
  "session.moved": (hop) => {
    AgentLog.moved(hop);
    MessageLog.moved(hop.from, hop.to);
  },
};

const TOPICS: Topic[] = Object.keys(HEARD).filter(Events.isTopic);

const isHeard = (event: SidecarEvent): event is SidecarEvent<Heard> => Object.hasOwn(HEARD, event.topic);

const hear = <T extends Heard>({ data, topic }: SidecarEvent<T>): void => HEARD[topic](data);

/** Follows the event log for what Sidecar already tells its windows. */
const follow = (): (() => void) => {
  let offset = Events.end();
  return Events.subscribe(() => {
    const slice = Events.read(offset, TOPICS);
    offset = slice.offset;
    for (const event of slice.events) if (isHeard(event)) hear(event);
  });
};

export const NewsLog = { follow };
