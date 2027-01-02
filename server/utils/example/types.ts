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

/** What people really said, by the moment it was said in. */
export type Talk = Record<string, [said: string, reply: string][]>;
