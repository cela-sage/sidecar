import z from "zod";

export type DrawnIcon = `M${string}`;

const NAMED = /^[a-z][a-zA-Z0-9]*$/;
// A drawing is one path of lines and arcs, starting with its M, so no name of an icon can be taken for one.
const DRAWN = /^M[-\d.\s,MLHVAZhz]{1,1200}$/;

const isDrawn = (icon: string): icon is DrawnIcon => DRAWN.test(icon);
const isIcon = (icon: string): boolean => NAMED.test(icon) || isDrawn(icon);

/** What a project or a domain keeps as its icon: the name of one of Ink's, or a drawing of its own. */
export const FaceIcon = { Shape: z.string().refine(isIcon), isDrawn, isIcon };
