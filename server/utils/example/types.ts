export interface ExampleChat {
  said: string;
  reply?: string;
  reaction?: string;
}

export interface Moment {
  chats: ExampleChat[];
  alike: string[];
}

export type Moments = Record<string, Moment>;
