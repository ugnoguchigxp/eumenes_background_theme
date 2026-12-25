/**
 * What the studio knows of works, in numbers and words: read from outside its own folder here and in ./stage.ts and
 * ./making.ts, and nowhere else but in tests. This one is for both sides.
 */
import peach from "../../scripts/play/momotaro-river.json" with { type: "json" };
import { registered } from "../../scripts/play/registered";
import { form, recorded, type Work } from "../../src/play";

export {
	check,
	edited,
	editForm,
	emptyWork,
	form,
	lulls,
	partsOf,
	recorded,
	sceneFrom,
	tableAt,
	timetables,
	type Edit,
	type Edited,
	type Event,
	type Fault,
	type Judgement,
	type Timetable,
	type Work,
} from "../../src/play";
export { registered };
export {
	deeds,
	nameOf,
	namesIn,
	paces,
	pauses,
	speeds,
	times,
	told,
	wrong,
	type NameOf,
} from "../../scripts/play/japanese";
export { choices, type Choice } from "../../scripts/write/people";

/** Without this there is nothing to play. */
export const happens = ({ scenes }: Work) =>
	scenes.some(({ beats }) => beats.length > 0);

/** A work to begin from, which can be played. */
export const sample = recorded(form.parse(peach), registered);
