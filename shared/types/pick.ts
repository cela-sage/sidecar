export interface PickBox {
  height: number;
  width: number;
  x: number;
  y: number;
}

export interface PickAnchor {
  block?: string;
  label: string;
  page?: string;
  quote?: string;
  selector?: string;
  slug: string;
}

export interface PageElement {
  attributes: Record<string, string>;
  box: PickBox;
  html: string;
  label: string;
  selector: string;
  styles: Record<string, string>;
  tag: string;
  text: string;
}

/** Named apart from TypeScript's own `Pick`, which a file importing this would otherwise lose. */
export interface ElementPick extends PageElement {
  anchor?: PickAnchor;
  id: string;
  page?: string;
  picture?: string;
}
