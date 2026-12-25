/** Only the fields that hold something, so what was left out, empty, zero or false adds no key: `{ slug, ...filled({ reason }) }`. */
export const filled = <Fields extends object>(fields: Fields): Partial<Fields> => {
  const held: Partial<Fields> = {};
  for (const name in fields) if (fields[name]) held[name] = fields[name];
  return held;
};
