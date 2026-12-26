/** Digging: how long it takes, what can be dug and what is there afterwards, and the hole itself in numbers. */
import { expect, test } from "bun:test";
import { registered as everything } from "../scripts/play/registered";
import { STROKE, STROKES, strokesTo } from "../src/algorithms/strokes";
import { check, type Judgement, type Registered } from "../src/play";
import { digLong, dug, LOWERED, RAISED, strokeAt } from "../src/play/digging";
import { lying } from "../src/play/beginning";
import { nothing } from "../src/play/standing";
import {
	dugAt,
	facesOf,
	type Ground,
	shaping,
} from "../src/props/dughole/shape";
import { riverBank } from "../src/stages/river-bank/plan";
import { beat, type Loose } from "./play.fixture";

const registered: Registered = {
	stages: { "river-bank": riverBank },
	props: everything.props,
};
const props = {
	shovel: "shovel",
	hole: "dughole",
	hammer: "hammer",
	tub: "tub",
	stool: "stool",
};
/** Ann stands at a hole with a hammer in it, and has the shovel. */
const work = (events: Loose[], at: Loose = {}) => {
	const there = {
		ann: "bank",
		shovel: "ann",
		hole: "bank",
		hammer: "hole",
		...at,
	};
	return {
		format: 2,
		title: "Digging",
		seed: 1,
		cast: [{ id: "ann", name: "ann", person: {} }],
		props: Object.entries(props)
			.filter(([id]) => id in there)
			.map(([id, prop]) => ({ id, name: id, prop })),
		scenes: [
			{
				id: "s1",
				title: "",
				stage: "river-bank",
				time: "day",
				begins: { at: there },
				beats: events.map((event, i) =>
					beat(`b${i}`, { id: `e${i}`, ...event }),
				),
			},
		],
	};
};
const digs = (on?: string, what = "shovel") => ({
	do: "use",
	who: "ann",
	what,
	how: "dig",
	...(on && { on }),
});
const faults = (events: Loose[], at?: Loose) =>
	(check(work(events, at), registered) as Judgement).faults;

test("somebody digs for whole strokes, two at the least, until all that is said has been said", () => {
	expect(digLong(0)).toBeCloseTo(RAISED + 2 * STROKE + LOWERED);
	for (const least of [6.5, 8, 11.9, 20]) {
		const long = digLong(least);
		const strokes = (long - RAISED - LOWERED) / STROKE;
		expect(strokes).toBeCloseTo(Math.round(strokes));
		expect(RAISED + strokes * STROKE).toBeGreaterThanOrEqual(least - 1e-6);
		expect(long - least).toBeLessThan(STROKE + LOWERED + 1e-6);
	}
	const long = digLong(8);
	expect(strokeAt(0, long)).toEqual({ stroke: 0, at: 0 });
	expect(strokeAt(RAISED + STROKE + 0.5, long).stroke).toBe(1);
	expect(strokeAt(RAISED + STROKE + 0.5, long).at).toBeCloseTo(0.5);
	expect(strokeAt(long, long)).toEqual({ stroke: 2, at: STROKE });
});

const kinds = (events: Loose[], at?: Loose) =>
	faults(events, at).map(({ kind }) => kind);
const lays = { do: "putDown", who: "ann", what: "shovel" };
const takes = { do: "pickUp", who: "ann", what: "hammer" };

test("a hole is dug out, and what is in it can be taken then, but not before", () => {
	expect(kinds([digs("hole")])).toEqual([]);
	expect(kinds([lays, takes])).toContain("shutIn");
	expect(kinds([digs("hole"), lays, takes])).not.toContain("shutIn");
	// (With the shovel in their hands they cannot; and a hole is dug but once.)
	expect(kinds([digs("hole"), takes])).toEqual(["held"]);
	expect(kinds([digs("hole"), digs("hole")])).toEqual(["openAlready"]);
});
test("nothing else is dug, nor with anything else, nor with hands alone", () => {
	expect(kinds([digs()])).toEqual(["onWhat"]);
	expect(kinds([digs("tub")], { hole: "bank-beside", tub: "bank" })).toEqual([
		"cannot",
	]);
	expect(
		kinds([digs("hole", "stool")], { shovel: "bank-beside", stool: "ann" }),
	).toEqual(["cannot"]);
	expect(
		kinds([{ do: "open", who: "ann", what: "hole" }], {
			shovel: "bank-beside",
		}),
	).toEqual(["cannot"]);
	expect(kinds([digs("hole")], { hole: "washing-place" })).toEqual(["apart"]);
});
test("what lies at the mark of a hole lies beside that, as far from whoever is there", () => {
	const stage = riverBank;
	const now = { ...nothing(), pits: new Set(["hole"]) };
	for (const what of ["hole", "stool", "hammer"]) now.at.set(what, "bank");
	now.within.set("hammer", "hole");
	const away = (what: string) => {
		const { at } = lying(stage, what, now);
		const [x, z] = stage.marks.bank!.at;
		return [at[0] - x, at[1] - z] as const;
	};
	const [hole, stool, hammer] = ["hole", "stool", "hammer"].map(away);
	expect(Math.hypot(...stool!)).toBeCloseTo(Math.hypot(...hole!));
	expect(
		Math.hypot(stool![0] - hole![0], stool![1] - hole![1]),
	).toBeGreaterThan(0.7);
	expect(hammer).toEqual(hole!);
});

test("it opens from the first stroke until the last earth has come down, and there is earth on the blade between", () => {
	const track = {
		opens: new Map(),
		turns: new Map(),
		things: new Map([
			["hammer", [{ from: 0, shut: true as const }]],
			["stool", []],
		]),
	};
	const event = {
		id: "",
		do: "use",
		who: "ann",
		what: "shovel",
		how: "dig",
		on: "hole",
	} as const;
	const before = nothing();
	for (const what of ["hole", "stool", "hammer"]) before.at.set(what, "bank");
	before.within.set("hammer", "hole");
	const lies = { at: [1, 2] as const, yaw: 0, afloat: false };
	const long = digLong(8);
	dug(track as never, event, [10, 10 + long], before, lies as never);
	const first = 10 + RAISED;
	expect(track.opens.get("hole")).toEqual({
		from: first,
		to: first + 2 * STROKE + STROKES.lands,
	});
	expect(strokesTo(2 * STROKE + STROKES.lands)).toBe(3);
	expect(track.things.get("hammer")!.at(-1)).toEqual({
		from: first + 2 * STROKE + STROKES.heaved,
		...lies,
		in: "hole",
	} as never);
	expect(track.things.get("stool")).toEqual([]);
	const loads = track.turns.get("shovel") as {
		from: number;
		to: number;
		much: number;
	}[];
	expect(loads.map(({ much }) => much)).toEqual([1, 0, 1, 0, 1, 0]);
	expect(
		loads.every(
			({ from, to }, i) => from < to && (!i || loads[i - 1]!.to <= from),
		),
	).toBeTrue();
});

test.each(["earth", "snow"] as Ground[])(
	"a hole in %s is even before, and has a floor under its edge after",
	(ground) => {
		const many = 1 + facesOf().reduce((most, i) => Math.max(most, i), 0);
		const shape = {
			position: new Float32Array(many * 3),
			colour: new Float32Array(many * 4),
		};
		const shaped = shaping(ground);
		const long = 2 * STROKE + STROKES.lands;
		const heights = (seconds: number, near: number, far: number) => {
			const t = seconds / long;
			shaped(
				dugAt(seconds, t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)),
				shape,
			);
			const found: number[] = [];
			for (let i = 0; i < many; i++) {
				const [x, y, z] = shape.position.subarray(i * 3, i * 3 + 3);
				expect([x, y, z].every(Number.isFinite)).toBeTrue();
				const out = Math.hypot(x!, z!);
				if (out >= near && out <= far) found.push(y!);
			}
			return found;
		};
		expect(Math.max(...heights(0, 0, 0.5))).toBeLessThan(0.05);
		expect(Math.max(...heights(long, 0, 0.1))).toBeLessThan(0.04);
		expect(Math.max(...heights(long, 0.25, 0.5))).toBeGreaterThan(0.12);
		// (On the way it goes from stroke to stroke, and is never deeper than in the end.)
		const strokes = [0, 1, 2].map((i) =>
			dugAt(
				i * STROKE + 1.9,
				((t) => t * t * (3 - 2 * t))((i * STROKE + 1.9) / long),
			),
		);
		expect(strokes.map(({ stroke }) => stroke)).toEqual([0, 1, 2]);
		expect(strokes[0]!.much).toBeLessThan(strokes[1]!.much);
		expect(strokes[1]!.much).toBeLessThan(strokes[2]!.much);
	},
);
