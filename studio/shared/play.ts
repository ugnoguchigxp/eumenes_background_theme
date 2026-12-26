/**
 * What the studio knows of works, in numbers and words. Both sides read this.
 */
import { registered } from "../../scripts/play/registered";
import { form, recorded, type Work } from "../../src/play";
import { originals } from "./play/samples";

export {
	acts,
	angles,
	cameras,
	check,
	edited,
	editForm,
	emptyWork,
	form,
	heights,
	insideOf,
	isBasin,
	lights,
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
	signs,
	sizes,
	tableAt,
	timetables,
	withOwn,
	type Edit,
	type Edited,
	type Event,
	type Fault,
	type Judgement,
	type LightHow,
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
	filmings,
	gestures,
	lightings,
	calledIn,
	creatureActs,
	nameOf,
	namesIn,
	paces,
	pairings,
	pauses,
	shotAngles,
	shotHeights,
	shotSizes,
	signsSeen,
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
export const samples = originals.map((it) =>
	recorded(form.parse(it), registered),
);
export const sample = samples[0]!;
