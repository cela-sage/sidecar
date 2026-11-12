export type Place =
  | { kind: "conversation"; key: string }
  | { kind: "channel"; slug: string; thread?: string }
  | { kind: "board"; project: string }
  | { kind: "ticket"; slug: string };

export interface NavHistory {
  places: Place[];
  at: number;
}

export interface Stop {
  at: number;
  place: Place;
}

const CAP = 50;

const idOf = (place: Place): string => {
  if (place.kind === "conversation") return place.key;
  return place.kind === "board" ? place.project : place.slug;
};

const sameAs = (a: Place | undefined, b: Place): boolean => !!a && a.kind === b.kind && idOf(a) === idOf(b);

// Opening a thread is not a move, so the same place only refreshes its entry and Back returns to the pane as it was.
const EMPTY: NavHistory = { places: [], at: -1 };

const visit = (history: NavHistory, place: Place): NavHistory => {
  if (sameAs(history.places[history.at], place))
    return { ...history, places: history.places.map((one, at) => (at === history.at ? place : one)) };
  const places = [...history.places.slice(0, history.at + 1), place].slice(-CAP);
  return { places, at: places.length - 1 };
};

export interface NavStepOptions {
  history: NavHistory;
  by: 1 | -1;
  exists: (place: Place) => boolean;
}

const step = ({ history, by, exists }: NavStepOptions): Stop | undefined => {
  for (let at = history.at + by; at >= 0 && at < history.places.length; at += by) {
    const place = history.places[at];
    if (place && exists(place)) return { at, place };
  }
  return undefined;
};

export const Nav = { empty: EMPTY, sameAs, step, visit };
