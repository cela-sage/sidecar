import { Refusal } from "../../../lib/refusal.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import { PersonalityForm } from "../../../shared/utils/personality.ts";
import { plural } from "../../../shared/utils/text.ts";
import { PersonalityTool } from "../../../shared/utils/tool/index.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { keyOf } from "../conversation/list/paths.ts";
import { Reshaping } from "../person/reshape.ts";
import { Forms } from "../personality/forms.ts";
import { Voice } from "../personality/voice.ts";
import { Seating } from "../team/seating.ts";
import { ToolRuns } from "./bind.ts";

const canChange = (me: string, { seat }: LiveSession): boolean => {
  const mine = Seating.of(me);
  return mine?.role === "EA" || (mine?.role === "PL" && mine.project === seat.project);
};

const otherOf = (me: string, of: string): LiveSession => {
  const other = liveSessions().find(({ key }) => key === of);
  if (!other) throw new Refusal(`no agent has the key ${of}`, 2);
  if (canChange(me, other)) return other;
  throw new Refusal(
    "only Chief of Staff and a Project Lead in its own project change how another agent texts, so tell the user to ask that agent",
    2,
  );
};

const formOf = (key: string): PersonalityForm => Forms.of(key) ?? Voice.VOICES.real;

const heardBy = (key: string, isOwn: boolean): string => {
  const followers = Forms.followersOf(key).length;
  return [
    isOwn
      ? "changed, so text this way from your next message on"
      : `changed for ${Faces.nameOf(key)}, which hears it now`,
    ...(followers ? [`and for the ${plural(followers, "agent")} of that domain`] : []),
  ].join(", ");
};

export const PersonalityRuns = ToolRuns.bind(PersonalityTool, {
  personality: ({ of, told, ...lines }, session) => {
    const me = keyOf(session);
    const isOwn = !of || of === me;
    const key = isOwn ? me : otherOf(me, of).key;
    const now = Forms.of(key);
    if (!told && !Object.keys(lines).length) return PersonalityForm.textOf(formOf(key));
    if (!told)
      throw new Refusal("a change needs what the user said in `told`, since only they change a personality", 2);
    Reshaping.land({
      key,
      lines: { ...(now ? {} : Voice.VOICES.real), ...lines, told: PersonalityForm.toldNow(now?.told, told) },
      isOwn,
    });
    return `${heardBy(key, isOwn)}:\n\n${PersonalityForm.textOf(formOf(key))}`;
  },
});
