import { Refusal } from "../../../lib/refusal.ts";
import type { FaceChoice, FacePicks, LookShape } from "../../../shared/types/look.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { Role, TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import type { Drawing } from "../../../shared/utils/look/outfit.ts";
import { LookParts } from "../../../shared/utils/look/parts.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { Seating } from "../team/seating.ts";
import type { Sight } from "./agent.ts";
import { DomainLooks } from "./domain.ts";
import { Sprout } from "./sprout.ts";

export interface FacesAsked {
  key: string;
  rows?: number;
}

export interface FacePick {
  key: string;
  id: string;
}

const ROW = 4;
const STRIDE = 5;

const { EYES } = LookParts;

const seatOf = (key: string): Seat => {
  const seat = Seating.of(key);
  if (seat?.role && !["EA", "OA"].includes(seat.role)) return seat;
  throw new Refusal(`${key} is no lead and no Individual Contributor, so its face stays`, 2);
};

const homeOf = ({ domain, project, role }: Seat): TaskFile | undefined =>
  role === "DL" && project && domain ? DomainLooks.fileAt({ domain, project }) : undefined;

const shapesFor = (key: string, role?: Role): readonly LookShape[] => {
  const { shape } = Faces.bornAs(key, role);
  if (LookParts.isLead(role)) return LookParts.headsFrom(shape, Faces.headsBeside(key));
  const at = LookParts.SHAPES.findIndex((one) => one === shape);
  return [...LookParts.SHAPES.slice(at), ...LookParts.SHAPES.slice(0, at)];
};

const idOf = ({ eyes, shape }: Sight): string => `${shape} ${eyes}`;

// Its own face comes first, then every other pair of eyes once, so no two choices look at you the same way.
const plain = (key: string, { role }: Seat): (FaceChoice & { look: Sight })[] => {
  const born = Faces.bornAs(key, role);
  const [eyesAt, shapes] = [EYES.indexOf(born.eyes), shapesFor(key, role)];
  return EYES.map((_, n) => {
    const eyes = EYES[(eyesAt + n) % EYES.length] ?? born.eyes;
    const shape = shapes[(n * STRIDE) % shapes.length] ?? born.shape;
    return { id: idOf({ eyes, shape }), look: { eyes, shape } };
  });
};

const worn = ({ id, object, wear }: Drawing): FaceChoice => ({ id, look: { wear }, object });

const of = ({ key, rows = 1 }: FacesAsked): FacePicks => {
  const seat = seatOf(key);
  const home = homeOf(seat);
  if (!home) {
    const all = plain(key, seat);
    const choices = all.slice(0, rows * ROW);
    return { choices, hasMore: choices.length < all.length, on: idOf(Faces.seenAs(key, seat.role)) };
  }
  const look = DomainLooks.lookOf(home);
  const drawing = Sprout.jobOf(home);
  const isFree = !Sprout.isBusy(home);
  return {
    choices: look.drawn.map(worn),
    hasMore: isFree,
    ...filled({ drawing, on: look.worn?.id }),
    ...(look.before && look.before.id !== look.worn?.id ? { before: worn(look.before) } : {}),
  };
};

const unknown = (id: string): Refusal => new Refusal(`there is no face ${id} to pick`, 2);

const pick = ({ key, id }: FacePick): void => {
  const seat = seatOf(key);
  const home = homeOf(seat);
  if (home) {
    const { before, drawn } = DomainLooks.lookOf(home);
    const one = [...drawn, ...(before ? [before] : [])].find((drawing) => drawing.id === id);
    if (!one) throw unknown(id);
    DomainLooks.change(home, (look) => ({ ...look, worn: one }));
    return;
  }
  const one = plain(key, seat).find((choice) => choice.id === id);
  if (!one) throw unknown(id);
  Faces.restyle({ key, ...one.look });
  if (seat.project) DomainLooks.changed(seat.project);
};

const homeFor = (key: string): TaskFile => {
  const seat = seatOf(key);
  const home = homeOf(seat);
  if (home) return home;
  throw new Refusal("only a Domain Lead wears something for its job", 2);
};

const offer = (key: string): void => {
  const home = homeOf(seatOf(key));
  if (!home || Sprout.isBusy(home)) return;
  void Sprout.draw({ slug: home.slug }).catch((error: unknown) => console.error("[look] no faces to offer", error));
};

const more = (key: string): void => {
  const { slug } = homeFor(key);
  void Sprout.draw({ isMore: true, slug }).catch((error: unknown) => console.error("[look] no more faces", error));
};

export const LookPicks = { more, of, offer, pick };
