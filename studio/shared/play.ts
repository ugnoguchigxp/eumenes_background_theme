/**
 * What the studio knows of works, in numbers and words: read from outside its own folder here and in ./stage.ts and
 * ./making.ts, and nowhere else but in tests. This one is for both sides.
 */
import peach from "../../scripts/play/momotaro-river.json" with { type: "json" };
import tale from "../../scripts/play/momotaro.json" with { type: "json" };
import { registered } from "../../scripts/play/registered";
import { form, recorded, type Work } from "../../src/play";

export {
	check,
	edited,
	editForm,
	emptyWork,
	form,
	insideOf,
	isBasin,
	lulls,
	moods,
	needsOn,
	opening,
	name,
	orderForm,
	partsOf,
	playedAt,
	playedForm,
	recorded,
	sceneFrom,
	tableAt,
	timetables,
	withOwn,
	type Edit,
	type Edited,
	type Event,
	type Fault,
	type Judgement,
	type Order,
	type Played,
	type State,
	type Timetable,
	type Use,
	type Work,
} from "../../src/play";
export type { PropPlan } from "../../src/play/registered";
export { registered };
export { heard } from "../../scripts/play/heard";
export {
	deeds,
	doings,
	faces,
	gestures,
	inRoom,
	nameOf,
	namesIn,
	paces,
	pairings,
	pauses,
	speeds,
	spellOf,
	startles,
	states,
	times,
	told,
	valueOf,
	weathers,
	wordOf,
	wrong,
	type NameOf,
} from "../../scripts/play/japanese";
export { choices, type Choice } from "../../scripts/write/people";
export { clips, feet, sounds, voices } from "../../scripts/sound/shelf";
export { cuesOf, timingOf, type Cue } from "../../src/player/cues";
export { readOut } from "../../src/player/reading";
export {
	linesOf,
	trackOf,
	type Asked,
	type Track,
} from "../../src/player/track";

/** Without this there is nothing to play. */
export const happens = ({ scenes }: Work) =>
	scenes.some(({ beats }) => beats.length > 0);

/** Works to begin from, which can be played: a short one, and one with all that can be done in it. */
export const samples = [peach, tale].map((it) =>
	recorded(form.parse(it), registered),
);
export const sample = samples[0]!;
