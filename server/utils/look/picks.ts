import { Refusal } from "../../../lib/refusal.ts";
import type { FaceChoice, FacePicks } from "../../../shared/types/look.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { LookParts } from "../../../shared/utils/look/parts.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { Seating } from "../team/seating.ts";
import { DomainLooks } from "./domain.ts";
import { Sprout } from "./sprout.ts";
import type { Drawing } from "./store.ts";

export interface FacesAsked {
  key: string;
  rows?: number;
}

export interface FacePick {
  key: string;
  id: string;
}

const ROW = 4;
const STRIDE = 3;

const { EYES, SHAPES } = LookParts;

const seatOf = (key: string): Seat => {
  const seat = Seating.of(key);
  if (seat?.role && !["EA", "OA"].includes(seat.role)) return seat;
  throw new Refusal(`${key} is no lead and no Individual Contributor, so its face stays`, 2);
};

const homeOf = ({ domain, project, role }: Seat): TaskFile | undefined =>
  role === "DL" && project && domain ? DomainLooks.fileAt({ domain, project }) : undefined;

// Its own face comes first, then every other pair of eyes once, so no two choices look at you the same way.
const plain = (key: string, { role }: Seat): FaceChoice[] => {
  const born = Faces.bornAs(key);
  const [eyesAt, shapeAt] = [EYES.indexOf(born.eyes), SHAPES.findIndex((one) => one === born.shape)];
  return EYES.map((_, n) => {
    const eyes = EYES[(eyesAt + n) % EYES.length] ?? born.eyes;
    const shape = SHAPES[(shapeAt + n * STRIDE) % SHAPES.length] ?? born.shape;
    return role === "IC" ? { id: `${shape} ${eyes}`, look: { eyes, shape } } : { id: eyes, look: { eyes } };
  });
};

const plainOn = (key: string, seat: Seat): string => {
  const { eyes, shape } = { ...Faces.bornAs(key), ...Faces.pickedFor(key) };
  return seat.role === "IC" ? `${shape} ${eyes}` : eyes;
};

const worn = ({ id, object, wear }: Drawing): FaceChoice => ({ id, look: { wear }, object });

const of = ({ key, rows = 1 }: FacesAsked): FacePicks => {
  const seat = seatOf(key);
  const home = homeOf(seat);
  if (!home) {
    const all = plain(key, seat);
    const choices = all.slice(0, rows * ROW);
    return { choices, hasMore: choices.length < all.length, on: plainOn(key, seat) };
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
  const { eyes, shape } = one.look;
  Faces.restyle({ key, ...filled({ eyes, shape }) });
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
