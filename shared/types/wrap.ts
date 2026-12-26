/** An agent while the plan runs out: at work, finishing because it was asked to, asleep since, or stopped halfway by the limit. */
export interface WrapSeat {
  key: string;
  state: "asleep" | "finishing" | "stopped" | "working";
}

export interface WrapView {
  seats: WrapSeat[];
  /** When the limit that runs out starts again. */
  back?: number;
  /** Whether whoever stops goes on by themselves then. */
  isResuming: boolean;
}
