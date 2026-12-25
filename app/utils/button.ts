/** The button a press came from, which a panel grows out of. */
export const buttonOf = ({ currentTarget }: Event): HTMLElement => {
  if (!(currentTarget instanceof HTMLElement)) throw new TypeError("A press comes from its own button");
  return currentTarget;
};
