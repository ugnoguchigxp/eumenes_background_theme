/** What only the server reads from outside the studio: it writes works, times them and makes pages of them. */
import type {} from "../../scripts/play/page";
export { bodiesOf } from "../../scripts/play/acting";
export { readModel } from "../../scripts/play/acting/people";
export { pageOf } from "../../scripts/play/build";
export { turn } from "../../scripts/workshop";
export { buildWithNeighbours } from "../../scripts/film/neighbours";
export {
	encodeMovie,
	checkVideo,
	videoTools,
	type VideoTools,
} from "../../scripts/film/video";
export { claude } from "../../scripts/write/claude";
export { round, type Ask, type Round } from "../../scripts/write/round";
export { craft } from "../../scripts/write/rules";
export { cutVoice } from "../../scripts/sound/cut";
export { secondsOfMp3 } from "../../scripts/sound/mp3";
export { scores } from "../../scripts/sound/scores";
export { scoreOf } from "../../scripts/sound/score-of";
export { recordingsOf, saidIn } from "../../scripts/sound/score";
export {
	sample,
	sampleFile,
	trackFor,
	voiceFile,
} from "../../scripts/sound/kept";
export { createLarm } from "../../scripts/sound/larm";
export { larmOfEumenes } from "../../scripts/sound/neighbour";
export { timingOf, type Clip } from "../../src/player";
