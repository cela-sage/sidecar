import type {
  InkAvatarColor,
  InkAvatarEyes,
  InkAvatarHead,
  InkAvatarLogo,
  InkAvatarShape,
} from "@cela/design/utils/ink-avatar";

export type LookColor = Exclude<InkAvatarColor, "ink">;
/** A Project Lead wears the color of its project's logo, and so do the little ones that split off it. */
export type LeadColor = InkAvatarColor | InkAvatarLogo;
/** What the user asks for: a color of their own pick, or the logo's again. */
export type GivenColor = LeadColor | "auto";
export type LookEyes = InkAvatarEyes;
export type LookHead = InkAvatarHead;
export type LookShape = InkAvatarShape;

// What Sidecar settles of a face. `wear` is one of Ink's objects by its name, or a drawing as its markup.
export interface AgentLook {
  color?: LeadColor;
  eyes?: LookEyes;
  shape?: LookShape;
  wear?: string;
}

export interface ColorChoice {
  color: LookColor;
  holder?: string;
}

export interface ColorPicks {
  title: string;
  color: LookColor;
  choices: ColorChoice[];
}

export interface FaceChoice {
  id: string;
  object?: string;
  look: AgentLook;
}

export type LeadDrawing =
  { kind: "drawing"; awaited: number } | { kind: "checking" } | { kind: "failed"; failure: string };

export interface FacePicks {
  choices: FaceChoice[];
  on?: string;
  before?: FaceChoice;
  drawing?: LeadDrawing;
  hasMore: boolean;
}
