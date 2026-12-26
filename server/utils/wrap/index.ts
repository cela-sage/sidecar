import { WrapOffer } from "./offer.ts";
import { LostConnection } from "./lost.ts";
import { Resuming } from "./resume.ts";
import { WrapSeats } from "./seats.ts";
import { WrapSweep } from "./sweep.ts";

/** Agents that finish and go to sleep while the plan is nearly used up, and go on after it where the user wants that. */
export const WrapUp = {
  isResuming: Resuming.isOn,
  lost: LostConnection.sweep,
  offer: WrapOffer.make,
  resumeOnce: Resuming.once,
  setResuming: Resuming.set,
  sweep: WrapSweep,
  view: WrapSeats.view,
};
