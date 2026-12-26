import { EventSweep } from "../event/sweep.ts";
import { WrapOffer } from "./offer.ts";
import { Resuming } from "./resume.ts";
import { WrapSeats } from "./seats.ts";

/** Sees who is done, makes the offer and has whoever may go on do so, as conversations change. */
export const WrapSweep = EventSweep.of({
  topics: ["conversation.changed"],
  run: async () => {
    await WrapSeats.settleAll();
    await WrapOffer.look();
    await Resuming.stopped();
  },
  failure: "[wrap-up] could not look at who is done",
});
