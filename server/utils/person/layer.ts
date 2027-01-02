import type { Layer } from "../../../lib/rule/layers.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { Forms } from "../personality/forms.ts";
import { Choices } from "./choices.ts";
import { People } from "./people.ts";
import { PersonText } from "./text.ts";

export interface PersonLayerAsk {
  key: string;
  seat: Seat;
}

const of = ({ key, seat }: PersonLayerAsk): Layer => {
  const name = SidecarConfig.read().user?.trim();
  if (seat.role === "OA") return { level: "agent", of: Faces.nameOf(key), text: PersonText.nameOf(name) };
  const person = People.of(key);
  return {
    level: "agent",
    of: Faces.nameOf(key),
    edit: "your `remember` tool",
    text: PersonText.of({ ...person, ...filled({ form: Forms.of(key) }), isLead: Choices.isKeptBy(seat) }, name),
    ...(person ? { at: person.at } : {}),
  };
};

export const PersonLayer = { of };
