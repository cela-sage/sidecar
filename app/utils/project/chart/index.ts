import { CHART, faceIn, middleOf, styleOf } from "./frame";
import { addKey, domainPlaces, readingTop, rowsIn, teamPlaces, teamsTop } from "./rest";
import { editorPlace, stripPlaces } from "./strip";

export { frameOf } from "./frame";
export type { Box, ChartPlaces, Size } from "./frame";

/** Where every piece of the organization sits in the window, at rest and while a rule is open. */
export const Chart = {
  MOST: CHART.most,
  addKey,
  domainPlaces,
  editorPlace,
  faceIn,
  middleOf,
  readingTop,
  rowsIn,
  stripPlaces,
  styleOf,
  teamPlaces,
  teamsTop,
};
