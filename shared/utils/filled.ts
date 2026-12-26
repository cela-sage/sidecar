export const filled = <Fields extends object>(fields: Fields): Partial<Fields> => {
  const held: Partial<Fields> = {};
  for (const name in fields) if (fields[name]) held[name] = fields[name];
  return held;
};
