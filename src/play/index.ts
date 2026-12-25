/**
 * Plays a work in numbers: `check` says how much of it can be played, `timetables` when all of that happens, and
 * `sceneAt` what there is to see at a time. `edited` changes a work. Nothing is drawn here, and nothing remembered from
 * one time to the next.
 */
export { check, partsOf, read, type Fault, type Judgement } from "./check";
export type { Subject } from "./by-rule";
export { digest } from "./digest";
export { edited, editForm, type Edit, type Edited } from "./edit";
export { orderForm, type Order } from "./order";
export { playedAt, playedForm, type Played } from "./played";
export type {
	Body,
	Registered,
	Spot,
	StagePlan,
	Way,
	Wrong,
} from "./registered";
export { sceneAt, type PersonNow, type Scene } from "./scene";
export {
	emptyWork,
	form,
	moods,
	uses,
	name,
	weathers,
	type Event,
	type Hour,
	type Mood,
	type State,
	type Time,
	type Use,
	type Weather,
	type Work,
} from "./script";
export { insideOf } from "./standing";
export {
	lulls,
	sceneFrom,
	silences,
	tableAt,
	timetables,
	TURNS,
	type Lying,
	type Timetable,
	type Timing,
	LOWERS,
} from "./timetable";
export { recorded } from "./versions";
export { stepAt, type Step } from "./ways";
export type { Kind } from "./wrong";
