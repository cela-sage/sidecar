import type { Project } from "~~/shared/types/workstream/state";
import type { Speaker } from "~/utils/channel/cast";
import type { CardsAround } from "./kind";

interface Place {
  project?: string;
  where: string;
}

export interface Voice extends Place {
  name: string;
  speaker: Speaker;
}

export interface PostedBy {
  slug: string;
  speaker: Speaker;
}

const placed = (project: Project | undefined, place: string): Place => ({
  where: [project?.name, place].filter(Boolean).join(" · "),
  ...filled({ project: project?.key }),
});

/** Who a conversation's card speaks as, and where it works. */
const ofSession = (key: string, { projectOf, sessions }: CardsAround): Voice => {
  const speaker = ChannelCast.speakerIn({ key, sessions });
  const session = sessions.find((one) => one.key === key);
  const place = session ? placed(projectOf({ session }), Notices.whereOf(session)) : { where: "" };
  return { name: speaker.name, speaker, ...place };
};

/** Who a channel's card speaks as, in the channel it was posted in. */
const inChannel = ({ slug, speaker }: PostedBy, { nameOf, projectOf }: CardsAround): Voice => ({
  name: speaker.name,
  speaker,
  ...placed(projectOf({ slug }), `# ${nameOf(slug)}`),
});

export const Voices = { inChannel, ofSession };
