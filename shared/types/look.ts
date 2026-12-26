import type {
  InkAvatarColor,
  InkAvatarEyes,
  InkAvatarHead,
  InkAvatarLogo,
  InkAvatarShape,
} from "@cela/design/utils/ink-avatar";

export type LookColor = Exclude<InkAvatarColor, "ink">;
export type LeadColor = InkAvatarColor | InkAvatarLogo;
export type GivenColor = LeadColor | "auto";
export type LookEyes = InkAvatarEyes;
export type LookHead = InkAvatarHead;
export type LookShape = InkAvatarShape;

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
