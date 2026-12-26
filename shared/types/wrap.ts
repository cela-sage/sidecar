export interface WrapSeat {
  key: string;
  state: "asleep" | "finishing" | "stopped" | "working";
}

export interface WrapView {
  seats: WrapSeat[];
  back?: number;
  isResuming: boolean;
}
