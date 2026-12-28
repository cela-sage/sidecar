// A fence is matched first so an <svg> written inside one stays its text, and one left open runs to the end.
const SVG_OR_FENCE =
  /(?<=^|\n) {0,3}(`{3,}|~{3,})[^\n]*[\s\S]*?(?:\n {0,3}\1[`~]*[ \t]*(?=\n|$)|$)|(?<=^|\n[ \t]*\n) {0,3}(<svg[\s>][\s\S]*?<\/svg>)[ \t]*(?=\n[ \t]*\n|\n?$)/gi;

const fenceOf = (svg: string): string => {
  const ticks = "`".repeat(Math.max(2, ...(svg.match(/`+/g) ?? []).map((run) => run.length)) + 1);
  return `${ticks}svg\n${svg}\n${ticks}`;
};

// The parser keeps html literal, so a reply's own <svg> block becomes an svg fence, which draws as a picture.
const of = (value: string): string =>
  value.replace(SVG_OR_FENCE, (block, _fence?: string, svg?: string) => (svg ? fenceOf(svg) : block));

export const SvgFences = { of };
