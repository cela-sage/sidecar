export interface Arranging<T> {
  items: T[];
  saved?: string[];
  idOf: (item: T) => string;
}

export interface Placing {
  shown: string[];
  saved?: string[];
  id: string;
  to: number;
}

const arranged = <T>({ items, saved = [], idOf }: Arranging<T>): T[] => {
  const rank = (item: T): number => {
    const at = saved.indexOf(idOf(item));
    return at < 0 ? saved.length : at;
  };
  return items.toSorted((a, b) => rank(a) - rank(b));
};

const placed = ({ shown, saved = [], id, to }: Placing): string[] => {
  const order = shown.filter((one) => one !== id);
  order.splice(to, 0, id);
  return [...order, ...saved.filter((one) => !order.includes(one))];
};

/** The new order of what is on screen, where what is not keeps the place it had among them. */
const woven = (all: string[], shown: string[]): string[] => {
  const next = shown.filter((id) => all.includes(id)).values();
  return all.map((id) => (shown.includes(id) ? (next.next().value ?? id) : id));
};

export const Order = { arranged, placed, woven };
