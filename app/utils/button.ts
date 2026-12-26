export const buttonOf = ({ currentTarget }: Event): HTMLElement => {
  if (!(currentTarget instanceof HTMLElement)) throw new TypeError("A press comes from its own button");
  return currentTarget;
};
