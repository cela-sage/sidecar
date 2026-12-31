import { ChannelRaised } from "../channels/raised.ts";
import { Crew } from "./crew.ts";
import { Guests } from "./guests.ts";
import { ChannelOffline } from "./offline.ts";
import { post, withdraw } from "./post.ts";
import { react } from "./react.ts";
import { read, take } from "./take.ts";

export const Channels = {
  confirm: ChannelOffline.confirm,
  invite: Guests.invite,
  keyOf: Guests.keyOf,
  kill: Crew.kill,
  memberOf: Crew.memberOf,
  moved: Crew.moved,
  post,
  react,
  read,
  resume: Crew.resume,
  summary: ChannelRaised.summary,
  take,
  uninvite: Guests.uninvite,
  withdraw,
};
