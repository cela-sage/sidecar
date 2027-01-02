import type { Talk } from "../types.ts";

export const VIDEOS = {
  "quick question": [
    ["do you know the number or no", "can I give you like a roundabout number"],
    ["is there a bag of it", "yeah there it is pull it out"],
    ["are you wanting new skincare stuff", "no I'm good with that right now"],
  ],
  "what does it mean": [["so we're basically doing a riff off", "yeah actually yeah it's called a riff off"]],
  "how is it going": [["Was yours nice?", "So delicious."]],
  "what do you think": [
    ["but after that you don't want to start your own business", "no I don't think so"],
    ["So nobody's better than nobody.", "Yeah, that's what I was saying."],
  ],
  "you got it wrong": [["you don't need a primer because they stay on fine", "all right that's fine"]],
  "good news": [["you're the first person to get all three questions right", "wow man I must be a good guy"]],
  "bad news": [["it's Canadian trivia", "oh snap"]],
  joke: [["what year was Canada founded", "before the dawn of time"]],
} satisfies Talk;
