/** A piece of code without the room that all of its lines leave before them. */
const dedented = (code: string): string => {
  const rows = code.replace(/^(?:[^\S\n]*\n)+|\s+$/g, "").split("\n");
  const indents = rows.filter((row) => row.trim()).map((row) => /^\s*/.exec(row)?.[0].length ?? 0);
  const most = Math.min(...indents);
  return rows.map((row) => row.slice(most)).join("\n");
};

export const CodeRows = { dedented };
