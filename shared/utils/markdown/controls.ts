import type { ElementNode } from "comark";
import { ControlProps, PressControls } from "../press/control.ts";
import { attached, type InkShape } from "./entry.ts";
import { PartsTold } from "./told.ts";

const fits = (node: ElementNode): boolean => !!PressControls.controlOf(node);

export const CONTROLS = {
  field: attached({
    ...PartsTold.PARTS.field,
    fits,
    props: ControlProps.field,
  }),
  choice: attached({
    ...PartsTold.PARTS.choice,
    fits,
    lines: "- option",
    props: ControlProps.choice,
  }),
  switch: attached({
    ...PartsTold.PARTS.switch,
    fits,
    props: ControlProps.switch,
  }),
  slider: attached({
    ...PartsTold.PARTS.slider,
    fits,
    props: ControlProps.slider,
  }),
} satisfies Record<string, InkShape>;
