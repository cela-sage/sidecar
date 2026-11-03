import assert from "node:assert/strict";
import { test } from "node:test";
import { PictureView } from "./picture-view.ts";

const WINDOW = { height: 800, width: 1200 };
const STAGE = { height: 800 - 60 - 28, width: 1200 - 96 };

test("a picture that fits keeps its own size, and a big one shrinks into the stage", () => {
  assert.equal(PictureView.fitOf({ isSvg: false, natural: { height: 200, width: 300 }, window: WINDOW }), 1);
  const natural = { height: STAGE.height * 2, width: STAGE.width * 2 };
  assert.equal(PictureView.fitOf({ isSvg: false, natural, window: WINDOW }), 0.5);
});

test("a vector grows to fill the stage inside its card padding", () => {
  const fit = PictureView.fitOf({ isSvg: true, natural: { height: 100, width: 200 }, window: WINDOW });
  assert.equal(fit, (STAGE.width - 48) / 200);
});

test("a picture with no size yet reads as fit", () => {
  assert.equal(PictureView.fitOf({ isSvg: false, natural: { height: 0, width: 0 }, window: WINDOW }), 1);
});

test("a picture smaller than the window stays centred wherever it is dragged", () => {
  const pan = PictureView.clamp({ pan: { x: 90, y: -40 }, shown: { height: 300, width: 400 }, window: WINDOW });
  assert.deepEqual(pan, { x: 0, y: 0 });
});

test("a bigger picture pans until its edge meets the window's", () => {
  const shown = { height: 1600, width: 2400 };
  const middle = PictureView.centreOf(WINDOW).y;
  const far = PictureView.clamp({ pan: { x: 5000, y: 5000 }, shown, window: WINDOW });
  assert.deepEqual(far, { x: 600, y: shown.height / 2 - middle });
  const near = PictureView.clamp({ pan: { x: -5000, y: -5000 }, shown, window: WINDOW });
  assert.deepEqual(near, { x: -600, y: WINDOW.height - middle - shown.height / 2 });
});

test("zooming about a point keeps the picture's point under it", () => {
  const at = { x: 100, y: -50 };
  const pan = { x: 20, y: 10 };
  const next = PictureView.zoomAbout({ at, pan, ratio: 2 });
  assert.equal((at.x - next.x) / 2, at.x - pan.x);
  assert.equal((at.y - next.y) / 2, at.y - pan.y);
});
