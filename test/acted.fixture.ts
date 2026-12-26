/** Two people, and what a test gives them, who act on one of the stages that there are: what is wrong with that, and when all of it happens. */
import { expect } from "bun:test";
import { registered } from "../scripts/play/registered";
import {
	check,
	type Judgement,
	type Registered,
	sceneAt,
	timetables,
} from "../src/play";
import { stoneSquare } from "../src/stages/stone-square/plan";
import { beat, body, type Loose } from "./play.fixture";

export const real: Registered = {
	...registered,
	stages: { ...registered.stages, "stone-square": stoneSquare },
};
export type Given = {
	stage?: string;
	/** Where others are than ann, who is at `meeting`, and ben within reach of her. */
	at?: Loose;
	are?: Loose;
	/** What there is, by the thing that it is; or with what is asked of it. */
	props?: Record<string, string | { prop: string; values?: Loose }>;
	/** Beats of a scene that goes on from this one, and how that begins. */
	next?: { begins: "as-left" | { at: Loose; are?: Loose }; beats: Loose[][] };
	/** What its beats leave open is made up. */
	made?: boolean;
};
/** The id of an event is `e`, its beat and its place there; in the scene after, `f`. */
const laid = (beats: Loose[][], id: string) =>
	beats.map((events, i) =>
		beat(
			`${id}b${i}`,
			...events.map((it, k) => ({ id: `${id}${i}-${k}`, ...it })),
		),
	);
export const work = (
	beats: Loose[][],
	{ stage = "stone-square", at, are, props = {}, next, made }: Given = {},
) => ({
	format: 2,
	title: "Two",
	seed: 1,
	cast: ["ann", "ben"].map((id) => ({ id, name: id, person: {} })),
	props: Object.entries(props).map(([id, it]) => ({
		id,
		name: id,
		...(typeof it === "string" ? { prop: it } : it),
	})),
	scenes: [
		{
			begins: {
				at: { ann: "meeting", ben: "meeting-beside", ...at },
				...(are && { are }),
			},
			beats: laid(beats, "e"),
		},
		...(next ? [{ begins: next.begins, beats: laid(next.beats, "f") }] : []),
	].map((scene, i) => ({
		id: `s${i}`,
		title: "",
		stage,
		time: "day",
		...(made && { seen: "by-rule" }),
		...scene,
	})),
});
/** What is wrong, by the event that it is about, or by whom or what. */
export const wrong = (beats: Loose[][], given?: Given) =>
	check(work(beats, given), real).faults.map((it) => [
		it.of,
		...("kind" in it ? [it.kind, ...it.names] : [it]),
	]);
export function played(beats: Loose[][], given?: Given) {
	const judged = check(work(beats, given), real) as Judgement;
	expect(judged.faults).toEqual([]);
	const tables = timetables(judged, real, { bodies: { ann: body, ben: body } });
	const [table] = tables;
	return {
		tables,
		table: table!,
		judged,
		at: (second: number, of = table!) => sceneAt(of, second),
		person: (who: string, second: number) =>
			sceneAt(table!, second).people.get(who)!,
		move: (who: string, act: string) =>
			table!.people.get(who)!.moves.find((it) => it.act === act)!,
		when: (id: string) => table!.events.find((it) => it.id === id)!,
	};
}
export const far = (one: readonly number[], other: readonly number[]) =>
	Math.hypot(one[0]! - other[0]!, one[1]! - other[1]!);
